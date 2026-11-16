import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { WorkspaceSettingsPage } from '#/features/workspaces/components/workspace-settings-page'

const workspaceRoute = getRouteApi('/_authed/w/$workspace')

export const Route = createFileRoute('/_authed/w/$workspace/settings')({
  head: () => ({ meta: [{ title: 'Workspace settings · Taskr' }] }),
  component: SettingsRoute,
})

function SettingsRoute() {
  const { workspace } = workspaceRoute.useLoaderData()
  return <WorkspaceSettingsPage workspace={workspace} />
}
