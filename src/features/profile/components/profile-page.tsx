import { SelectField } from '#/components/select-field'
import { Card, CardContent, CardDescription, CardHeader } from '#/components/ui/card'
import { UserAvatar } from '#/components/user-avatar'
import { ContributionGrid } from '#/features/activity/components/contribution-grid'
import { TaskTypeBreakdown } from '#/features/profile/components/task-type-breakdown'
import { TimeZoneCard } from '#/features/profile/components/time-zone-card'
import type { Profile } from '#/features/profile/profile.functions'
import { filterFromValue, filterValue } from '#/features/profile/profile.rules'
import type { ProfileFilter } from '#/features/profile/profile.schemas'

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many)

// Profile page (F-26): the user's contribution grid (F-22) and, on one's own profile, the time zone (D-23).
// Layout (D-70, D-71): a large avatar with the name below, centred; the grid centred without a card, with the
// project filter under it (opposite the legend); then the completed tasks and the streak, and the types completed.
// The filter applies to all of them.
export function ProfilePage({
  profile,
  onFilterChange,
}: {
  profile: Profile
  onFilterChange: (filter: ProfileFilter) => void
}) {
  const { user, isMe, activity, streaks, types, workspaces, filter, knownFilter } = profile

  return (
    <div className="flex flex-col items-center gap-10">
      <header className="flex flex-col items-center gap-3 text-center">
        <UserAvatar name={user.name} size="lg" className="size-24" fallbackClassName="text-3xl" />
        <div className="flex flex-col items-center gap-0.5">
          <h1 className="text-2xl font-semibold">{user.name}</h1>
          {isMe ? <span className="text-sm text-muted-foreground">You</span> : null}
        </div>
      </header>

      {/* As wide as the grid: the blocks below it (w-0 min-w-full) take its width without widening the section. */}
      <section aria-labelledby="profile-activity" className="flex w-fit max-w-full flex-col gap-4">
        <h2 id="profile-activity" className="sr-only">
          Completed tasks
        </h2>
        {knownFilter ? (
          <>
            <ContributionGrid
              activity={activity}
              unit={['task completed', 'tasks completed']}
              label={`Tasks completed by ${user.name} over the last year`}
              controls={
                <SelectField
                  aria-label="Projects shown"
                  size="sm"
                  className="-ml-2 border-transparent bg-transparent px-2 text-xs text-muted-foreground shadow-none hover:border-transparent hover:bg-muted hover:text-foreground data-[size=sm]:h-7"
                  value={filterValue(filter)}
                  onValueChange={(value) => onFilterChange(filterFromValue(value))}
                  options={[
                    { value: '', label: 'All projects' },
                    ...workspaces.map((w) => ({
                      label: w.name,
                      options: [
                        { value: w.slug, label: `All of ${w.name}` },
                        ...w.projects.map((p) => ({ value: `${w.slug}/${p.key}`, label: p.name })),
                      ],
                    })),
                  ]}
                />
              }
            />
            <div className="grid w-0 min-w-full gap-4 sm:grid-cols-2">
              <StatCard
                label="Tasks completed"
                value={activity.total}
                unit=""
                lines={[
                  `${plural(activity.total, 'task', 'tasks')} completed in the last year. Credited to the assignee.`,
                  isMe ? null : 'Only projects you can see are counted.',
                ]}
              />
              <StatCard
                label="Current streak"
                value={streaks.current}
                unit={plural(streaks.current, 'day', 'days')}
                lines={[
                  `Longest: ${streaks.longest} ${plural(streaks.longest, 'day', 'days')}. Days in a row with a completed task.`,
                ]}
              />
            </div>
            <div className="w-0 min-w-full">
              <TaskTypeBreakdown types={types} />
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            This workspace or project is not available here.{' '}
            <button type="button" className="underline" onClick={() => onFilterChange({})}>
              Show all projects
            </button>
          </p>
        )}
      </section>

      {isMe ? (
        <div className="w-full max-w-3xl">
          <TimeZoneCard timeZone={profile.timeZone} />
        </div>
      ) : null}
    </div>
  )
}

// A headline figure (D-71): its name, the number in large, then what it counts.
function StatCard({
  label,
  value,
  unit,
  lines,
}: {
  label: string
  value: number
  unit: string
  lines: (string | null)[]
}) {
  return (
    <Card className="gap-2">
      <CardHeader>
        <CardDescription className="font-medium text-foreground">{label}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="flex items-baseline gap-1.5">
          <span className="text-3xl font-semibold tabular-nums">{value}</span>
          {unit ? <span className="text-sm text-muted-foreground">{unit}</span> : null}
        </p>
        {lines.map((line) =>
          line ? (
            <p key={line} className="text-xs text-muted-foreground">
              {line}
            </p>
          ) : null,
        )}
      </CardContent>
    </Card>
  )
}
