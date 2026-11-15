// Server-side check of a Cloudflare Turnstile token (D-30), for the server functions that the captcha plugin of
// Better Auth does not cover (it only guards Better Auth's HTTP endpoints). A token is valid once.
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export async function verifyTurnstile(
  token: string,
  remoteIp: string | undefined,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) throw new Error('TURNSTILE_SECRET_KEY is not set')
  const body = new FormData()
  body.append('secret', secret)
  body.append('response', token)
  if (remoteIp) body.append('remoteip', remoteIp)
  const response = await fetch(SITEVERIFY_URL, { method: 'POST', body })
  if (!response.ok) return false
  const result = (await response.json()) as { success?: boolean }
  return result.success === true
}
