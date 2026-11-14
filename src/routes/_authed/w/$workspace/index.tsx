import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { WorkspaceHomePage } from '#/features/workspaces/components/workspace-home-page'

const workspaceRoute = getRouteApi('/_authed/w/$workspace')

export const Route = createFileRoute('/_authed/w/$workspace/')({
  component: WorkspaceHomeRoute,
})

function WorkspaceHomeRoute() {
  const { workspace } = workspaceRoute.useLoaderData()
  return <WorkspaceHomePage workspace={workspace} />
}
