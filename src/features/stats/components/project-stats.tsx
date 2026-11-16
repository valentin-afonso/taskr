import { Link } from '@tanstack/react-router'
import { AlertTriangleIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { ColorDot } from '#/components/color-dot'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import type { ProjectRef } from '#/features/projects/project.schemas'
import type { ProjectStats } from '#/features/stats/stats.functions'
import { averageOf, percentDone } from '#/features/stats/stats.rules'
import { TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { taskTypeLabels, taskTypes } from '#/features/tasks/task.rules'
import type { VersionRow } from '#/features/versions/version.functions'
import { nextPlanned } from '#/features/versions/version.rules'
import { formatShortDay } from '#/lib/days'

// Bars of the overview: black on a grey track (magnitude, not identity); each bar is named by its text label. Only
// the data end is rounded, the baseline end stays square.
const barClass = 'bg-foreground'

// BR-180: the main progress bar follows the current version = the next planned version (D-28).
export function CurrentVersionCard({
  versions,
  projectRef,
}: {
  versions: VersionRow[]
  projectRef: ProjectRef
}) {
  const next = nextPlanned(versions)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Current version</CardTitle>
        <CardDescription>Progress of the next planned version.</CardDescription>
      </CardHeader>
      <CardContent>
        {next ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-xl font-semibold">{next.name}</span>
              <span className="text-sm text-muted-foreground">
                {next.doneCount}/{next.taskCount} tasks done
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={next.taskCount}
              aria-valuenow={next.doneCount}
              aria-label={`Tasks done in ${next.name}`}
              className="h-2 overflow-hidden bg-muted"
            >
              <div
                className="h-full rounded-r bg-foreground"
                style={{ width: `${percentDone(next.doneCount, next.taskCount)}%` }}
              />
            </div>
            <span className="text-sm font-medium">
              {percentDone(next.doneCount, next.taskCount)}%
            </span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No planned version.{' '}
            <Link to="/w/$workspace/p/$project/versions" params={projectRef} className="underline">
              Plan one
            </Link>{' '}
            to follow its progress.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function BarList({ rows }: { rows: { id: string; label: ReactNode; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li
          key={row.id}
          className="grid grid-cols-[minmax(0,8rem)_1fr_2.5rem] items-center gap-3 text-sm"
        >
          <span className="flex min-w-0 items-center gap-2 truncate">{row.label}</span>
          <span className="h-2 overflow-hidden bg-muted" aria-hidden>
            <span
              className={`block h-full rounded-r ${barClass}`}
              style={{ width: `${(row.count / max) * 100}%` }}
            />
          </span>
          <span className="text-right tabular-nums">{row.count}</span>
        </li>
      ))}
    </ul>
  )
}

// BR-182: live tasks per column, in board order.
export function StatusBreakdownCard({ byStatus }: { byStatus: ProjectStats['byStatus'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By status</CardTitle>
      </CardHeader>
      <CardContent>
        <BarList
          rows={byStatus.map((s) => ({
            id: s.id,
            count: s.count,
            label: (
              <>
                <ColorDot color={s.color} className="size-2 shrink-0" />
                <span className="truncate">{s.name}</span>
              </>
            ),
          }))}
        />
      </CardContent>
    </Card>
  )
}

// BR-182: live tasks per type (D-13), every type listed.
export function TypeBreakdownCard({ byType }: { byType: ProjectStats['byType'] }) {
  const counts = new Map(byType.map((t) => [t.type, t.count]))
  return (
    <Card>
      <CardHeader>
        <CardTitle>By type</CardTitle>
      </CardHeader>
      <CardContent>
        <BarList
          rows={taskTypes.map((type) => ({
            id: type,
            count: counts.get(type) ?? 0,
            label: (
              <>
                <TaskTypeBadge type={type} />
                <span className="truncate text-muted-foreground">{taskTypeLabels[type]}</span>
              </>
            ),
          }))}
        />
      </CardContent>
    </Card>
  )
}

// BR-182: due before today (viewer's calendar, D-23) and not done.
export function OverdueCard({
  overdue,
  projectRef,
  projectKey,
}: {
  overdue: ProjectStats['overdue']
  projectRef: ProjectRef
  projectKey: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Overdue</CardTitle>
        <CardDescription>Past their due date and not done.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {overdue.total === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing overdue.</p>
        ) : (
          <>
            <p className="flex items-center gap-2 text-sm font-medium">
              <AlertTriangleIcon className="size-4 text-foreground" aria-hidden />
              {overdue.total} overdue task{overdue.total === 1 ? '' : 's'}
            </p>
            <ul className="flex flex-col gap-2 text-sm">
              {overdue.tasks.map((t) => (
                <li key={t.number} className="flex items-baseline gap-2">
                  <Link
                    to="/w/$workspace/p/$project/tasks/$number"
                    params={{ ...projectRef, number: String(t.number) }}
                    className="min-w-0 flex-1 truncate hover:underline"
                  >
                    <span className="font-mono text-xs text-muted-foreground">
                      {projectKey}-{t.number}
                    </span>{' '}
                    {t.title}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t.dueDate ? `due ${formatShortDay(t.dueDate)}` : null}
                    {t.assigneeName ? ` · ${t.assigneeName}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}

// BR-182: tasks completed per week, last 12 weeks (Monday first). Single series: the title names it, no legend.
export function VelocityCard({ velocity }: { velocity: ProjectStats['velocity'] }) {
  const max = Math.max(1, ...velocity.map((w) => w.count))
  const average = averageOf(velocity)
  const describe = (w: (typeof velocity)[number]) =>
    `Week of ${formatShortDay(w.week)}: ${w.count} task${w.count === 1 ? '' : 's'} completed`
  return (
    <Card>
      <CardHeader>
        <CardTitle>Velocity</CardTitle>
        <CardDescription>
          Tasks completed per week, last 12 weeks · {average.toFixed(1)} per week on average
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <div
          className="relative flex h-28 items-end gap-0.5 border-b border-foreground"
          aria-hidden
        >
          {velocity.map((w) => (
            <div key={w.week} title={describe(w)} className="flex h-full flex-1 items-end">
              <div
                className={`w-full rounded-t ${barClass}`}
                style={{ height: `${(w.count / max) * 100}%` }}
              />
            </div>
          ))}
          {/* Reference line: the weekly average named in the description. */}
          {average > 0 ? (
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground"
              style={{ bottom: `${(average / max) * 100}%` }}
            />
          ) : null}
        </div>
        <div className="flex justify-between text-xs text-muted-foreground" aria-hidden>
          <span>{formatShortDay(velocity[0].week)}</span>
          <span>This week</span>
        </div>
        <table className="sr-only">
          <caption>Tasks completed per week</caption>
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">Tasks completed</th>
            </tr>
          </thead>
          <tbody>
            {velocity.map((w) => (
              <tr key={w.week}>
                <td>{formatShortDay(w.week)}</td>
                <td>{w.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}
