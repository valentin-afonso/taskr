import { createFileRoute, getRouteApi } from '@tanstack/react-router'
import { VersionsPage } from '#/features/versions/components/versions-page'
import { VersionsPageSkeleton } from '#/features/versions/components/versions-skeleton'
import { listVersions } from '#/features/versions/version.functions'

const projectRoute = getRouteApi('/_authed/w/$workspace/p/$project')

export const Route = createFileRoute('/_authed/w/$workspace/p/$project/versions')({
  loader: async ({ params }) => ({
    versions: await listVersions({
      data: { workspace: params.workspace, project: params.project },
    }),
  }),
  head: ({ params }) => ({ meta: [{ title: `Versions · ${params.project} · Taskr` }] }),
  pendingComponent: VersionsPageSkeleton,
  component: VersionsRoute,
})

function VersionsRoute() {
  const { project } = projectRoute.useLoaderData()
  const params = Route.useParams()
  const { versions } = Route.useLoaderData()
  return (
    <VersionsPage
      projectRef={{ workspace: params.workspace, project: params.project }}
      myRole={project.myRole}
      versions={versions}
    />
  )
}
