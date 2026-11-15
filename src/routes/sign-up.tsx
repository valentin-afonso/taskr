import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { getCurrentUser, getTurnstileSiteKey } from '#/features/auth/auth.functions'
import { SignUpPage } from '#/features/auth/components/sign-up-page'
import { safeRedirect } from '#/features/auth/redirect'

export const Route = createFileRoute('/sign-up')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    const user = await getCurrentUser()
    // A demo visitor may sign in or sign up: it ends the demo (D-62).
    if (user && !user.isAnonymous) throw redirect({ href: safeRedirect(search.redirect) ?? '/w' })
    return { inDemo: user?.isAnonymous === true }
  },
  loader: () => getTurnstileSiteKey(),
  head: () => ({ meta: [{ title: 'Sign up · Taskr' }] }),
  component: SignUpRoute,
})

function SignUpRoute() {
  const siteKey = Route.useLoaderData()
  const { redirect: redirectTo } = Route.useSearch()
  const { inDemo } = Route.useRouteContext()
  return <SignUpPage siteKey={siteKey} redirectTo={redirectTo} inDemo={inDemo} />
}
