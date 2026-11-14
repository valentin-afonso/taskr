import { createFileRoute } from '@tanstack/react-router'

import { getCurrentUser } from '#/features/auth/auth.functions'
import { LandingPage } from '#/features/landing/components/landing-page'

export const Route = createFileRoute('/')({
  loader: () => getCurrentUser(),
  component: HomeRoute,
})

function HomeRoute() {
  return <LandingPage signedIn={Route.useLoaderData() !== null} />
}
