import { createFileRoute } from '@tanstack/react-router'

import { OnboardingPage } from '#/features/workspaces/components/onboarding-page'
import { listMyWorkspaces } from '#/features/workspaces/workspace.functions'

export const Route = createFileRoute('/_authed/onboarding')({
  loader: () => listMyWorkspaces(),
  head: () => ({ meta: [{ title: 'Get started · Taskr' }] }),
  component: OnboardingRoute,
})

function OnboardingRoute() {
  return <OnboardingPage workspaces={Route.useLoaderData()} />
}
