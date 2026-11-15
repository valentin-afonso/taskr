import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { ProjectOverviewPage } from '#/features/projects/components/project-overview-page'
import { listProjectMembers } from '#/features/projects/project.functions'
import { listVersions } from '#/features/versions/version.functions'

const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

export const Route = createFileRoute('/_authed/w/$workspace/p/$project/')({
  loader: async ({ params }) => {
    const ref = { workspace: params.workspace, project: params.project }
    const [versions, members] = await Promise.all([
      listVersions({ data: ref }),
      listProjectMembers({ data: ref }),
    ])
    return { versions, members }
  },
  component: ProjectOverviewRoute,
})

function ProjectOverviewRoute() {
  const { project } = projectRoute.useLoaderData()
  const { versions, members } = Route.useLoaderData()
  return <ProjectOverviewPage project={project} versions={versions} members={members} />
}
