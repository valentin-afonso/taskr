import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { canManageWorkspace } from '#/lib/workspace'

const workspaceRoute = getRouteApi('/_authed/w/$workspace')

export const Route = createFileRoute('/_authed/w/$workspace/')({
  component: WorkspaceHome,
})

// Projects list. Projects themselves come with the domain schema (phase 2-3).
function WorkspaceHome() {
  const { workspace } = workspaceRoute.useLoaderData()

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Projects</h1>
      <div className="rounded-lg border border-dashed bg-background p-10 text-center">
        <p className="font-medium">No projects yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {canManageWorkspace(workspace.myRole)
            ? 'Projects you create in this workspace will show up here.'
            : 'Projects you are added to will show up here.'}
        </p>
      </div>
    </section>
  )
}
