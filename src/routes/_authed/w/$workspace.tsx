import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router'

import { AppHeader } from '#/features/workspaces/components/app-header'
import { getWorkspace, listMyWorkspaces } from '#/features/workspaces/workspace.functions'
import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

export const Route = createFileRoute('/_authed/w/$workspace')({
  loader: async ({ params }) => {
    if (!workspaceSlugSchema.safeParse(params.workspace).success) throw notFound()
    const [workspace, workspaces] = await Promise.all([
      getWorkspace({ data: { slug: params.workspace } }),
      listMyWorkspaces(),
    ])
    return { workspace, workspaces }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.workspace.name} · Taskr` : 'Taskr' }],
  }),
  component: WorkspaceLayout,
  notFoundComponent: WorkspaceNotFound,
})

function WorkspaceLayout() {
  const { workspace, workspaces } = Route.useLoaderData()
  const { user } = Route.useRouteContext()

  return (
    <div className="min-h-screen bg-background">
      <AppHeader current={workspace} workspaces={workspaces} user={user} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

function WorkspaceNotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center"
    >
      <h1 className="text-xl font-semibold">Workspace not found</h1>
      <p className="text-sm text-muted-foreground">
        It does not exist, or you are not a member of it.
      </p>
      <Link to="/w" className="text-sm underline">
        Go to my workspaces
      </Link>
    </main>
  )
}
