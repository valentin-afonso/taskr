import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import type { ProjectMemberRow, ProjectSummary } from '#/features/projects/project.functions'
import type { VersionRow } from '#/features/versions/version.functions'
import { latestRelease, nextPlanned } from '#/features/versions/version.rules'

// Phase 3 overview: description, versions, team. Progress, stats and the contribution grid come later (D-28, D-16).
export function ProjectOverviewPage({
  project,
  versions,
  members,
}: {
  project: ProjectSummary
  versions: VersionRow[]
  members: ProjectMemberRow[]
}) {
  const latest = latestRelease(versions)
  const next = nextPlanned(versions)
  const team = members.filter((m) => m.role !== null)

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
        </CardHeader>
        <CardContent>
          {project.description ? (
            // Plain text for now; Markdown rendering (D-19) arrives with the task descriptions.
            <p className="text-sm whitespace-pre-wrap">{project.description}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No description.</p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Versions</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Latest release</dt>
                <dd className="font-mono">{latest ? latest.name : '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Next version</dt>
                <dd className="font-mono">{next ? next.name : '—'}</dd>
              </div>
            </dl>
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
                  <span className="truncate">{m.name}</span>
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
