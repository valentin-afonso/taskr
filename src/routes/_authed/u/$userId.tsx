import type { QueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { ProfilePage } from '#/features/profile/components/profile-page'
import { getProfile } from '#/features/profile/profile.functions'
import { profileFilterSchema } from '#/features/profile/profile.schemas'
import { listProjectNav } from '#/features/projects/project.functions'
import { myDueCountQuery } from '#/features/tasks/task.queries'
import { userIdSchema } from '#/features/tasks/task.schemas'
import { AppShell } from '#/features/workspaces/components/app-shell'
import type { WorkspaceSummary } from '#/features/workspaces/components/workspace-switcher'
import { getWorkspace, listMyWorkspaces } from '#/features/workspaces/workspace.functions'
import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'
import { readLastWorkspace } from '#/lib/last-workspace-cookie'

// Profile page /u/$userId?workspace=…&project=… (P-06, F-26): visible to oneself and to people sharing a workspace
// (O-15 → D-58), 404 otherwise. It is outside the workspace layout, but keeps the full sidebar (2026-11-18): that of
// the last workspace opened (cookie `last_workspace`), else of the first one. The grid filter does not change it.
export const Route = createFileRoute('/_authed/u/$userId')({
  validateSearch: profileFilterSchema,
  loaderDeps: ({ search }) => ({ workspace: search.workspace, project: search.project }),
  loader: async ({ params, deps, context }) => {
    if (!userIdSchema.safeParse(params.userId).success) throw notFound()
    // The remembered workspace is loaded with the rest; if the viewer left it, the first one is loaded afterwards.
    const remembered = workspaceSlugSchema.safeParse(readLastWorkspace()).data
    const [profile, workspaces, rememberedShell] = await Promise.all([
      getProfile({ data: { userId: params.userId, ...deps } }),
      listMyWorkspaces(),
      remembered ? loadWorkspaceShell(remembered, context.queryClient) : undefined,
    ])
    const first = workspaces[0]
    const shell =
      rememberedShell ??
      (first ? await loadWorkspaceShell(first.slug, context.queryClient) : undefined)
    return { profile, workspaces, workspace: shell?.workspace, projects: shell?.projects ?? [] }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.profile.user.name} · Taskr` : 'Taskr' }],
  }),
  component: ProfileRoute,
  notFoundComponent: ProfileNotFound,
})

// What the workspace layout loads for its sidebar; undefined when the viewer is not (or no longer) a member.
async function loadWorkspaceShell(slug: string, queryClient: QueryClient) {
  try {
    const [workspace, projects] = await Promise.all([
      getWorkspace({ data: { slug } }),
      listProjectNav({ data: { workspace: slug } }),
      queryClient.ensureQueryData(myDueCountQuery(slug)),
    ])
    return { workspace, projects }
  } catch {
    return undefined
  }
}

function ProfileLayout({
  workspaces,
  workspace,
  projects,
  children,
}: {
  workspaces: WorkspaceSummary[]
  workspace?: React.ComponentProps<typeof AppShell>['workspace']
  projects?: React.ComponentProps<typeof AppShell>['projects']
  children: React.ReactNode
}) {
  const { user, sidebarOpen } = Route.useRouteContext()
  return (
    <AppShell
      sidebarOpen={sidebarOpen}
      user={user}
      workspace={workspace}
      workspaces={workspaces}
      projects={projects}
    >
      {children}
    </AppShell>
  )
}

function ProfileRoute() {
  const { profile, workspaces, workspace, projects } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  return (
    <ProfileLayout workspaces={workspaces} workspace={workspace} projects={projects}>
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
