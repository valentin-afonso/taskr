import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

import { getCurrentUser } from '#/features/auth/auth.functions'

// Navigation guard for signed-in pages. This is UX only: every server function checks the session itself.
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    return { user }
  },
  component: Outlet,
})
