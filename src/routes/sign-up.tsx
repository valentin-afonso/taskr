import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { getCurrentUser, getTurnstileSiteKey } from '#/features/auth/auth.functions'
import { SignUpPage } from '#/features/auth/components/sign-up-page'
import { safeRedirect } from '#/features/auth/redirect'

export const Route = createFileRoute('/sign-up')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: async ({ search }) => {
    if (await getCurrentUser()) throw redirect({ href: safeRedirect(search.redirect) ?? '/w' })
  },
  loader: () => getTurnstileSiteKey(),
  head: () => ({ meta: [{ title: 'Sign up · Taskr' }] }),
  component: SignUpRoute,
})

function SignUpRoute() {
  const siteKey = Route.useLoaderData()
  const { redirect: redirectTo } = Route.useSearch()
  return <SignUpPage siteKey={siteKey} redirectTo={redirectTo} />
}
