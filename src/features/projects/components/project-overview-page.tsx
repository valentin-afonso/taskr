import { Link } from '@tanstack/react-router'

import { Markdown } from '#/components/markdown'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import type { Activity, TopContributors } from '#/features/activity/activity.rules'
import { ContributionGrid } from '#/features/activity/components/contribution-grid'
import { TopContributorsCard } from '#/features/activity/components/top-contributors-card'
import type { ProjectMemberRow, ProjectSummary } from '#/features/projects/project.functions'
import type { ProjectRef } from '#/features/projects/project.schemas'
import {
  CurrentVersionCard,
  OverdueCard,
  StatusBreakdownCard,
  TypeBreakdownCard,
  VelocityCard,
} from '#/features/stats/components/project-stats'
import type { ProjectStats } from '#/features/stats/stats.functions'
import { VersionProgress } from '#/features/versions/components/version-progress'
import type { VersionRow } from '#/features/versions/version.functions'
import { sortVersionsDesc } from '#/features/versions/version.rules'

// The overview lists every planned version and this many of the latest releases (the versions page has them all).
const releasedShown = 3

// Project overview (F-23, J-08): progress of the current version, contribution grid, statistics (D-28, D-16), top
// contributors (D-69).
export function ProjectOverviewPage({
  projectRef,
  project,
  versions,
  members,
  stats,
  activity,
  contributors,
}: {
  projectRef: ProjectRef
  project: ProjectSummary
  versions: VersionRow[]
  members: ProjectMemberRow[]
  stats: ProjectStats
  activity: Activity
  contributors: TopContributors
}) {
  const team = members.filter((m) => m.role !== null)
  const sorted = sortVersionsDesc(versions)
  const shownVersions = [
    ...sorted.filter((v) => v.status === 'planned').reverse(),
    ...sorted.filter((v) => v.status === 'released').slice(0, releasedShown),
  ]

  return (
    // grid-cols-1 (minmax(0, 1fr)): an implicit column grows to its content and overflowed at 320 px (D-64).
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <CurrentVersionCard versions={versions} projectRef={projectRef} />

        <Card>
          <CardHeader>
            <CardTitle>Activity</CardTitle>
            <CardDescription>
              {activity.total} task{activity.total === 1 ? '' : 's'} touched in the last year
              (created, edited, moved, commented or completed; one per task and day).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ContributionGrid
              activity={activity}
              unit={['task touched', 'tasks touched']}
              label={`Activity of ${project.name} over the last year`}
            />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <StatusBreakdownCard byStatus={stats.byStatus} />
          <TypeBreakdownCard byType={stats.byType} />
          <VelocityCard velocity={stats.velocity} />
          <OverdueCard overdue={stats.overdue} projectRef={projectRef} projectKey={project.key} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <TopContributorsCard contributors={contributors} />

        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent>
            {project.description ? (
              <Markdown>{project.description}</Markdown>
            ) : (
              <p className="text-sm text-muted-foreground">No description.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Versions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {shownVersions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No versions yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {shownVersions.map((v) => (
                  <li key={v.id} className="flex flex-col gap-1">
                    <span className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-mono">{v.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {v.status === 'released' ? 'Released' : 'Planned'}
                      </span>
                    </span>
                    <VersionProgress done={v.doneCount} total={v.taskCount} />
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/w/$workspace/p/$project/versions"
              params={projectRef}
              className="text-sm underline"
            >
              All versions
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Team</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2 text-sm">
              {team.map((m) => (
                <li key={m.memberId} className="flex items-center justify-between gap-2">
                  <Link
                    to="/u/$userId"
                    params={{ userId: m.userId }}
                    className="truncate hover:underline"
                  >
                    {m.name}
                  </Link>
                  <span className="text-xs text-muted-foreground capitalize">{m.role}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
