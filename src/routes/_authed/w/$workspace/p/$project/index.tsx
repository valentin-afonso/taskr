import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { getProjectActivity } from '#/features/activity/activity.functions'
import { ProjectOverviewPage } from '#/features/projects/components/project-overview-page'
import { ProjectOverviewSkeleton } from '#/features/projects/components/project-skeletons'
import { listProjectMembers } from '#/features/projects/project.functions'
import { getProjectStats } from '#/features/stats/stats.functions'
import { listVersions } from '#/features/versions/version.functions'

const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

export const Route = createFileRoute('/_authed/w/$workspace/p/$project/')({
  loader: async ({ params }) => {
    const ref = { workspace: params.workspace, project: params.project }
    const [versions, members, stats, activity] = await Promise.all([
      listVersions({ data: ref }),
      listProjectMembers({ data: ref }),
      getProjectStats({ data: ref }),
      getProjectActivity({ data: ref }),
    ])
    return { versions, members, stats, activity }
  },
  pendingComponent: ProjectOverviewSkeleton,
  component: ProjectOverviewRoute,
})

function ProjectOverviewRoute() {
  const { project } = projectRoute.useLoaderData()
  const params = Route.useParams()
  const { versions, members, stats, activity } = Route.useLoaderData()
  return (
    <ProjectOverviewPage
      projectRef={{ workspace: params.workspace, project: params.project }}
      project={project}
      versions={versions}
      members={members}
      stats={stats}
      activity={activity}
    />
  )
}
