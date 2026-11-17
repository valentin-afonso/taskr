import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { ProjectListPage } from '#/features/projects/components/project-list-page'
import { ProjectListSkeleton } from '#/features/projects/components/project-skeletons'
import { listProjects } from '#/features/projects/project.functions'

const workspaceRoute = getRouteApi('/_authed/w/$workspace')

export const Route = createFileRoute('/_authed/w/$workspace/')({
  loader: async ({ params }) => ({
    projects: await listProjects({ data: { workspace: params.workspace } }),
  }),
  pendingComponent: ProjectListSkeleton,
  component: WorkspaceHomeRoute,
})

function WorkspaceHomeRoute() {
  const { workspace } = workspaceRoute.useLoaderData()
  const { projects } = Route.useLoaderData()
  return (
    <ProjectListPage workspace={workspace.slug} myRole={workspace.myRole} projects={projects} />
  )
}
