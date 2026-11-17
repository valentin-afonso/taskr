import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { ProjectSettingsPage } from '#/features/projects/components/project-settings-page'
import { ProjectSettingsSkeleton } from '#/features/projects/components/project-skeletons'
import { listProjectMembers } from '#/features/projects/project.functions'
import { listStatuses } from '#/features/statuses/status.functions'
import { listTags } from '#/features/tags/tag.functions'

const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

export const Route = createFileRoute('/_authed/w/$workspace/p/$project/settings')({
  loader: async ({ params }) => {
    const ref = { workspace: params.workspace, project: params.project }
    const [members, statuses, tags] = await Promise.all([
      listProjectMembers({ data: ref }),
      listStatuses({ data: ref }),
      listTags({ data: ref }),
    ])
    return { members, statuses, tags }
  },
  head: ({ params }) => ({ meta: [{ title: `Project settings · ${params.project} · Taskr` }] }),
  pendingComponent: ProjectSettingsSkeleton,
  component: ProjectSettingsRoute,
})

function ProjectSettingsRoute() {
  const { project } = projectRoute.useLoaderData()
  const params = Route.useParams()
  const { members, statuses, tags } = Route.useLoaderData()
  return (
    <ProjectSettingsPage
      projectRef={{ workspace: params.workspace, project: params.project }}
      project={project}
      members={members}
      statuses={statuses}
      tags={tags}
    />
  )
}
