// "Try demo" (J-01, BR-200): Turnstile, anonymous visitor, sandbox. The Worker only makes three calls (Turnstile,
// Better Auth, the clone function): the copy of ~3,000 rows runs in Postgres (H-01, P-14 → D-62).
import { getRequestHeaders } from '@tanstack/react-start/server'
import { eq } from 'drizzle-orm'

import { cloneSandbox, findSandbox, type SandboxLocation } from '#/features/demo/server/sandbox'
import { type Failure, fail } from '#/lib/action-result'
import { auth } from '#/server/auth/auth'
import { verifyTurnstile } from '#/server/auth/turnstile'
import { db } from '#/server/db/client'
import { user } from '#/server/db/schema'

export type StartDemoResult =
  | ({ ok: true } & SandboxLocation)
  | { ok: true; signedIn: true }
  | Failure

export async function startDemo(captchaToken: string): Promise<StartDemoResult> {
  const headers = getRequestHeaders()
  const session = await auth.api.getSession({ headers })
  if (session) {
    // A signed-in user keeps their session: the demo would sign them out.
    if (!session.user.isAnonymous) return { ok: true, signedIn: true }
    const sandbox = await findSandbox(session.user.id)
    if (sandbox) return { ok: true, ...sandbox }
    return fail('Your demo has ended. Sign out from the demo to start a new one.')
  }

  const ip = headers.get('cf-connecting-ip') ?? undefined
  if (!(await verifyTurnstile(captchaToken, ip))) {
    return fail('The verification failed. Try again.')
  }

  // Through auth.api, not HTTP: the captcha plugin guards /sign-in/anonymous for direct calls only. The session
  // cookie is set on this response by the tanstackStartCookies plugin.
  const { user: visitor } = await auth.api.signInAnonymous({ headers })
  try {
    return { ok: true, ...(await cloneSandbox(visitor.id)) }
  } catch (error) {
    // No visitor without a sandbox (the template may be missing): the cascade also removes the new session.
    await db.delete(user).where(eq(user.id, visitor.id))
    throw error
  }
}
