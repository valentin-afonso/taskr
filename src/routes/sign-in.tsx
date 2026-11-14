import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { getCurrentUser } from '#/features/auth/auth.functions'
import { SignInPage } from '#/features/auth/components/sign-in-page'
import { safeRedirect } from '#/features/auth/redirect'

export const Route = createFileRoute('/sign-in')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    if (await getCurrentUser()) throw redirect({ href: safeRedirect(search.redirect) ?? '/w' })
  },
  head: () => ({ meta: [{ title: 'Sign in · Taskr' }] }),
  component: SignInRoute,
})

function SignInRoute() {
  const { redirect: redirectTo } = Route.useSearch()
  return <SignInPage redirectTo={redirectTo} />
}
