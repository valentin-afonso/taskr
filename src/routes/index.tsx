import { createFileRoute } from '@tanstack/react-router'

import { getCurrentUser, getTurnstileSiteKey } from '#/features/auth/auth.functions'
import { LandingPage } from '#/features/landing/components/landing-page'

export const Route = createFileRoute('/')({
  loader: async () => {
    const [user, siteKey] = await Promise.all([getCurrentUser(), getTurnstileSiteKey()])
    return { user, siteKey }
  },
  component: HomeRoute,
})

function HomeRoute() {
  const { user, siteKey } = Route.useLoaderData()
  return (
    <LandingPage signedIn={user !== null} inDemo={user?.isAnonymous === true} siteKey={siteKey} />
  )
}
