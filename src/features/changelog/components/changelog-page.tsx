import { Link } from '@tanstack/react-router'
import { ExternalLinkIcon } from 'lucide-react'

import type { Changelog } from '#/features/changelog/changelog.functions'
import { publicChangelogPath } from '#/features/changelog/changelog.rules'
import { ChangelogVersions } from '#/features/changelog/components/changelog-versions'
import type { ProjectSummary } from '#/features/projects/project.functions'
import { can } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'

// Private changelog of the project (F-19, J-07): released versions by semver, then "Upcoming" (D-14, BR-123). Task
// titles link to their page.
export function ChangelogPage({
  projectRef,
  project,
  changelog,
}: {
  projectRef: ProjectRef
  project: ProjectSummary
  changelog: Changelog
}) {
  const renderTitle = (task: { number: number; title: string }) => (
    <Link
      to="/w/$workspace/p/$project/tasks/$number"
      params={{ ...projectRef, number: String(task.number) }}
      className="hover:underline"
    >
      {task.title}
    </Link>
  )

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>Done features, bug fixes and performance improvements, by version.</p>
        {project.changelogPublic ? (
          <a
            href={publicChangelogPath(projectRef.workspace, project.key)}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
          >
            Public page
            <ExternalLinkIcon className="size-3.5" aria-hidden />
          </a>
        ) : can(project.myRole, 'project.settings') ? (
          <Link
            to="/w/$workspace/p/$project/settings"
            params={projectRef}
            className="underline underline-offset-2 hover:text-foreground"
          >
            Make it public
          </Link>
        ) : null}
      </div>

      <section aria-labelledby="changelog-released" className="flex flex-col gap-2">
        <h2 id="changelog-released" className="text-lg font-semibold">
          Released
        </h2>
        {changelog.released.length > 0 ? (
          <ChangelogVersions
            entries={changelog.released}
            projectKey={project.key}
            level={3}
            renderTitle={renderTitle}
          />
        ) : (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No released version yet. Release one from the{' '}
            <Link to="/w/$workspace/p/$project/versions" params={projectRef} className="underline">
              versions
            </Link>{' '}
            page.
          </p>
        )}
      </section>

      {changelog.upcoming.length > 0 ? (
        <section aria-labelledby="changelog-upcoming" className="flex flex-col gap-2">
          <h2 id="changelog-upcoming" className="text-lg font-semibold">
            Upcoming
          </h2>
          <ChangelogVersions
            entries={changelog.upcoming}
            projectKey={project.key}
            level={3}
            renderTitle={renderTitle}
          />
        </section>
      ) : null}
    </div>
  )
}
