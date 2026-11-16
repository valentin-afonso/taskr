import { createFileRoute, Link, notFound } from '@tanstack/react-router'

import { ProfilePage } from '#/features/profile/components/profile-page'
import { getProfile } from '#/features/profile/profile.functions'
import { profileFilterSchema } from '#/features/profile/profile.schemas'
import { userIdSchema } from '#/features/tasks/task.schemas'
import { AppHeader } from '#/features/workspaces/components/app-header'

// Profile page /u/$userId?workspace=…&project=… (P-06, F-26): visible to oneself and to people sharing a workspace
// (O-15 → D-58), 404 otherwise.
export const Route = createFileRoute('/_authed/u/$userId')({
  validateSearch: profileFilterSchema,
  loaderDeps: ({ search }) => ({ workspace: search.workspace, project: search.project }),
  loader: async ({ params, deps }) => {
    if (!userIdSchema.safeParse(params.userId).success) throw notFound()
    const profile = await getProfile({ data: { userId: params.userId, ...deps } })
    return { profile }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.profile.user.name} · Taskr` : 'Taskr' }],
  }),
  component: ProfileRoute,
  notFoundComponent: ProfileNotFound,
})

function ProfileLayout({ children }: { children: React.ReactNode }) {
  const { user } = Route.useRouteContext()
  return (
    <div className="min-h-screen bg-background">
      <AppHeader user={user} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8">
        {children}
      </main>
    </div>
  )
}

function ProfileRoute() {
  const { profile } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  return (
    <ProfileLayout>
      <ProfilePage
        profile={profile}
        onFilterChange={(filter) => navigate({ search: filter, replace: true })}
      />
    </ProfileLayout>
  )
}

function ProfileNotFound() {
  return (
    <ProfileLayout>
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
