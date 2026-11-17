import { createFileRoute, getRouteApi } from '@tanstack/react-router'

import { getChangelog } from '#/features/changelog/changelog.functions'
import { ChangelogPage } from '#/features/changelog/components/changelog-page'
import { ChangelogSkeleton } from '#/features/changelog/components/changelog-skeleton'

const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

// Private changelog of the project (F-19, J-07), for its members.
export const Route = createFileRoute('/_authed/w/$workspace/p/$project/changelog')({
  loader: async ({ params }) => ({
    changelog: await getChangelog({
      data: { workspace: params.workspace, project: params.project },
    }),
  }),
  head: ({ params }) => ({ meta: [{ title: `Changelog · ${params.project} · Taskr` }] }),
  pendingComponent: ChangelogSkeleton,
  component: ChangelogRoute,
})

function ChangelogRoute() {
  const { project } = projectRoute.useLoaderData()
  const params = Route.useParams()
  const { changelog } = Route.useLoaderData()
  return (
    <ChangelogPage
      projectRef={{ workspace: params.workspace, project: params.project }}
      project={project}
      changelog={changelog}
    />
  )
}
