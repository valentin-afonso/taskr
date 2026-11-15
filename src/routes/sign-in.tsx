import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { getCurrentUser } from '#/features/auth/auth.functions'
import { SignInPage } from '#/features/auth/components/sign-in-page'
import { safeRedirect } from '#/features/auth/redirect'

export const Route = createFileRoute('/sign-in')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    const user = await getCurrentUser()
    // A demo visitor may sign in or sign up: it ends the demo (D-62).
    if (user && !user.isAnonymous) throw redirect({ href: safeRedirect(search.redirect) ?? '/w' })
    return { inDemo: user?.isAnonymous === true }
  },
  head: () => ({ meta: [{ title: 'Sign in · Taskr' }] }),
  component: SignInRoute,
})

function SignInRoute() {
  const { redirect: redirectTo } = Route.useSearch()
  const { inDemo } = Route.useRouteContext()
  return <SignInPage redirectTo={redirectTo} inDemo={inDemo} />
}
