import { NativeSelect } from '#/components/native-select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Label } from '#/components/ui/label'
import { UserAvatar } from '#/components/user-avatar'
import { ContributionGrid } from '#/features/activity/components/contribution-grid'
import { TimeZoneCard } from '#/features/profile/components/time-zone-card'
import type { Profile } from '#/features/profile/profile.functions'
import { filterFromValue, filterValue } from '#/features/profile/profile.rules'
import type { ProfileFilter } from '#/features/profile/profile.schemas'

// Profile page (F-26): the user's contribution grid (F-22) and, on one's own profile, the time zone (D-23).
export function ProfilePage({
  profile,
  onFilterChange,
}: {
  profile: Profile
  onFilterChange: (filter: ProfileFilter) => void
}) {
  const { user, isMe, activity, workspaces, filter, knownFilter } = profile
  const scopeName = scopeLabel(profile)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-3">
        <UserAvatar name={user.name} className="size-10" />
        <h1 className="text-2xl font-semibold">{user.name}</h1>
        {isMe ? <span className="text-sm text-muted-foreground">(you)</span> : null}
      </header>

      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <CardTitle>Completed tasks</CardTitle>
            <CardDescription>
              {activity.total} task{activity.total === 1 ? '' : 's'} completed in the last year
              {scopeName ? ` in ${scopeName}` : ''}, credited to the assignee.
              {isMe ? '' : ' Only projects you can see are counted.'}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="profile-scope" className="text-sm text-muted-foreground">
              Show
            </Label>
            <NativeSelect
              id="profile-scope"
              value={knownFilter ? filterValue(filter) : ''}
              onChange={(event) => onFilterChange(filterFromValue(event.target.value))}
            >
              <option value="">All projects</option>
              {workspaces.map((w) => (
                <optgroup key={w.slug} label={w.name}>
                  <option value={w.slug}>All of {w.name}</option>
                  {w.projects.map((p) => (
                    <option key={p.key} value={`${w.slug}/${p.key}`}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </div>
        </CardHeader>
        <CardContent>
          {knownFilter ? (
            <ContributionGrid
              activity={activity}
              unit={['task completed', 'tasks completed']}
              label={`Tasks completed by ${user.name} over the last year`}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              This workspace or project is not available here.{' '}
              <button type="button" className="underline" onClick={() => onFilterChange({})}>
                Show all projects
              </button>
            </p>
          )}
        </CardContent>
      </Card>

      {isMe ? <TimeZoneCard timeZone={profile.timeZone} /> : null}
    </div>
  )
}

function scopeLabel({ workspaces, filter, knownFilter }: Profile): string | null {
  if (!filter.workspace || !knownFilter) return null
  const workspace = workspaces.find((w) => w.slug === filter.workspace)
  if (!workspace) return null
  const project = workspace.projects.find((p) => p.key === filter.project)
  return project ? project.name : workspace.name
}
