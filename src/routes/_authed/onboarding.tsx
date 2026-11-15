import { createFileRoute } from '@tanstack/react-router'

import { DemoGonePage } from '#/features/demo/components/demo-gone-page'
import { OnboardingPage } from '#/features/workspaces/components/onboarding-page'
import { listMyWorkspaces } from '#/features/workspaces/workspace.functions'

export const Route = createFileRoute('/_authed/onboarding')({
  loader: () => listMyWorkspaces(),
  head: () => ({ meta: [{ title: 'Get started · Taskr' }] }),
  component: OnboardingRoute,
})

function OnboardingRoute() {
  const { user } = Route.useRouteContext()
  const workspaces = Route.useLoaderData()
  if (user.isAnonymous) return <DemoGonePage />
  return <OnboardingPage workspaces={workspaces} />
}
