import { Link } from '@tanstack/react-router'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { UserAvatar } from '#/components/user-avatar'
import {
  type Contributor,
  contributorDays,
  type TopContributors,
} from '#/features/activity/activity.rules'
import { ActivitySparkline } from '#/features/activity/components/activity-sparkline'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// Top contributors of the project overview (D-69): the 3 people who completed the most tasks over the last 30 days,
// then the viewer's own rank when they are below. Sober on purpose (D-66): a rank, no podium nor medal.
export function TopContributorsCard({ contributors }: { contributors: TopContributors }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top contributors</CardTitle>
        <CardDescription>Most tasks completed in the last {contributorDays} days.</CardDescription>
      </CardHeader>
      <CardContent>
        {contributors.top.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No completed tasks in the last {contributorDays} days.
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {contributors.top.map((c) => (
              <ContributorRow key={c.userId} contributor={c} />
            ))}
          </ol>
        )}
        {contributors.you ? (
          <div className="mt-3 border-t pt-3">
            <ContributorRow contributor={contributors.you} you />
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function ContributorRow({
  contributor: c,
  you = false,
}: {
  contributor: Contributor
  you?: boolean
}) {
  const Item = you ? 'div' : 'li'
  return (
    <Item className="group flex items-center gap-3">
      <span className="w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
        <span className="sr-only">Rank </span>
        {c.rank}
      </span>
      <UserAvatar name={c.name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to="/u/$userId"
          params={{ userId: c.userId }}
          className="truncate text-sm font-medium hover:underline"
        >
          {you ? 'You' : c.name}
        </Link>
        <span className="truncate text-xs text-muted-foreground">
          <span className="text-foreground">{plural(c.done, 'task done', 'tasks done')}</span>
          {' · '}
          {c.touched} touched
        </span>
      </div>
      <ActivitySparkline
        weeks={c.days}
        label={`${you ? 'Your' : `${c.name}'s`} tasks completed per day over the last ${contributorDays} days: ${c.done} in all.`}
        hoverLabel={`Tasks done, last ${contributorDays} days`}
        className="w-16 shrink-0"
      />
    </Item>
  )
}
