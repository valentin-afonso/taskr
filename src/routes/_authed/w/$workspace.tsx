import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'

import { listProjectNav } from '#/features/projects/project.functions'
import { myDueCountQuery } from '#/features/tasks/task.queries'
import { AppShell } from '#/features/workspaces/components/app-shell'
import { AppShellSkeleton } from '#/features/workspaces/components/app-shell-skeleton'
import { getWorkspace, listMyWorkspaces } from '#/features/workspaces/workspace.functions'
import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'
import { writeLastWorkspace } from '#/lib/last-workspace-cookie'

// `projects`: the sidebar navigation (2026-11-17). In this loader, the router.invalidate() of every action refreshes it.
// The badge of "My tasks" (D-68) is a query: loaded here for the first render, refetched after every mutation.
export const Route = createFileRoute('/_authed/w/$workspace')({
  loader: async ({ params, context }) => {
    if (!workspaceSlugSchema.safeParse(params.workspace).success) throw notFound()
    const [workspace, workspaces, projects] = await Promise.all([
      getWorkspace({ data: { slug: params.workspace } }),
      listMyWorkspaces(),
      listProjectNav({ data: { workspace: params.workspace } }),
      context.queryClient.ensureQueryData(myDueCountQuery(params.workspace)),
    ])
    return { workspace, workspaces, projects }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.workspace.name} · Taskr` : 'Taskr' }],
  }),
  // Another workspace, loading slowly: the whole shell changes (sidebar, header, page).
  pendingComponent: AppShellSkeleton,
  component: WorkspaceLayout,
  notFoundComponent: WorkspaceNotFound,
})

function WorkspaceLayout() {
  const { workspace, workspaces, projects } = Route.useLoaderData()
  const { user, sidebarOpen } = Route.useRouteContext()

  // Remembered for the pages outside a workspace (profile), which keep its sidebar.
  useEffect(() => writeLastWorkspace(workspace.slug), [workspace.slug])

  return (
    <AppShell
      sidebarOpen={sidebarOpen}
      user={user}
      workspace={workspace}
      workspaces={workspaces}
      projects={projects}
    >
      <Outlet />
    </AppShell>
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
