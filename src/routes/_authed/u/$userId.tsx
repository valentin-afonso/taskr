import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { ProfilePage } from '#/features/profile/components/profile-page'
import { getProfile } from '#/features/profile/profile.functions'
import { profileFilterSchema } from '#/features/profile/profile.schemas'
import { userIdSchema } from '#/features/tasks/task.schemas'
import { AppShell } from '#/features/workspaces/components/app-shell'
import type { WorkspaceSummary } from '#/features/workspaces/components/workspace-switcher'
import { listMyWorkspaces } from '#/features/workspaces/workspace.functions'

// Profile page /u/$userId?workspace=…&project=… (P-06, F-26): visible to oneself and to people sharing a workspace
// (O-15 → D-58), 404 otherwise. Outside any workspace: the sidebar lists the viewer's workspaces (2026-11-17).
export const Route = createFileRoute('/_authed/u/$userId')({
  validateSearch: profileFilterSchema,
  loaderDeps: ({ search }) => ({ workspace: search.workspace, project: search.project }),
  loader: async ({ params, deps }) => {
    if (!userIdSchema.safeParse(params.userId).success) throw notFound()
    const [profile, workspaces] = await Promise.all([
      getProfile({ data: { userId: params.userId, ...deps } }),
      listMyWorkspaces(),
    ])
    return { profile, workspaces }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.profile.user.name} · Taskr` : 'Taskr' }],
  }),
  component: ProfileRoute,
  notFoundComponent: ProfileNotFound,
})

function ProfileLayout({
  workspaces,
  children,
}: {
  workspaces: WorkspaceSummary[]
  children: React.ReactNode
}) {
  const { user, sidebarOpen } = Route.useRouteContext()
  return (
    <AppShell sidebarOpen={sidebarOpen} user={user} workspaces={workspaces}>
      {children}
    </AppShell>
  )
}

function ProfileRoute() {
  const { profile, workspaces } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  return (
    <ProfileLayout workspaces={workspaces}>
      <ProfilePage
        profile={profile}
        onFilterChange={(filter) => navigate({ search: filter, replace: true })}
      />
    </ProfileLayout>
  )
}

// The loader stopped at the 404: no workspace list for the switcher, which keeps its other entries.
function ProfileNotFound() {
  return (
    <ProfileLayout workspaces={[]}>
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <h1 className="text-xl font-semibold">Profile not found</h1>
        <p className="text-sm text-muted-foreground">
          It does not exist, or you do not share a workspace with this person.
        </p>
        <Link to="/w" className="text-sm underline">
          Go to my workspaces
        </Link>
      </div>
    </ProfileLayout>
  )
}
