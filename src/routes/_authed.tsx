import { createFileRoute, Outlet, redirect, useMatch, useRouterState } from '@tanstack/react-router'

import { getCurrentUser } from '#/features/auth/auth.functions'
import { CommandCenter } from '#/features/command/components/command-center'
import { TimeZoneSync } from '#/features/profile/components/time-zone-sync'
import { taskSearchSchema } from '#/features/tasks/task.schemas'
import { readSidebarOpen } from '#/lib/sidebar-cookie'

// Navigation guard for signed-in pages. This is UX only: every server function checks the session itself.
// `sidebarOpen` (cookie, 2026-11-17) lets the server render the sidebar of the app shell in its saved state.
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    return { user, sidebarOpen: readSidebarOpen() }
  },
  component: AuthedLayout,
})

// The demo banner (D-03) is in the app shell, above the page header (AppShell).
function AuthedLayout() {
  const { user } = Route.useRouteContext()
  return (
    <>
      <TimeZoneSync timeZone={user.timezone} />
      <Outlet />
      <RouteCommandCenter user={user} />
    </>
  )
}

// ⌘K and the shortcuts (D-64) know the current workspace and project through the route matches. The search of the
// task page is read from the location, which changes as soon as a navigation starts: the matches only change once
// its loaders are done, and "G K" then "C" in quick succession would otherwise lose the view.
function RouteCommandCenter({ user }: { user: { id: string; name: string } }) {
  const workspaceMatch = useMatch({ from: '/_authed/w/$workspace', shouldThrow: false })
  const projectMatch = useMatch({ from: '/_authed/w/$workspace/p/$project', shouldThrow: false })
  const location = useRouterState({ select: (s) => s.location })
  const workspace = workspaceMatch?.loaderData?.workspace
  const project = projectMatch?.loaderData?.project
  const onTasksPage =
    workspace !== undefined &&
    project !== undefined &&
    location.pathname.replace(/\/$/, '') === `/w/${workspace.slug}/p/${project.key}/tasks`
  const tasksSearch = onTasksPage ? taskSearchSchema.safeParse(location.search).data : undefined
  return (
    <CommandCenter
      context={{
        user: { id: user.id, name: user.name },
        workspace: workspace ? { slug: workspace.slug, name: workspace.name } : undefined,
        workspaces: workspaceMatch?.loaderData?.workspaces ?? [],
        project: project
          ? { key: project.key, name: project.name, myRole: project.myRole }
          : undefined,
        tasksSearch,
      }}
    />
  )
}
