import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

import { getCurrentUser } from '#/features/auth/auth.functions'
import { DemoBanner } from '#/features/demo/components/demo-banner'
import { TimeZoneSync } from '#/features/profile/components/time-zone-sync'

// Navigation guard for signed-in pages. This is UX only: every server function checks the session itself.
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    return { user }
  },
  component: AuthedLayout,
})

function AuthedLayout() {
  const { user } = Route.useRouteContext()
  return (
    <>
      <TimeZoneSync timeZone={user.timezone} />
      {user.isAnonymous && <DemoBanner createdAt={user.createdAt} />}
      <Outlet />
    </>
  )
}
