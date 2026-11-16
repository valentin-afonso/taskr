import { Link } from '@tanstack/react-router'

import { VersionBadge } from '#/features/projects/components/project-key-badge'
import type { ProjectSummary } from '#/features/projects/project.functions'
import { can } from '#/features/projects/project.rules'

const tabClass =
  '-mb-px border-b-2 border-transparent py-2 text-sm text-muted-foreground no-underline hover:text-foreground data-[status=active]:border-foreground data-[status=active]:font-medium data-[status=active]:text-foreground'

// The project name, set large and heavy, is the one strong element of the interface: everything around it stays
// quiet (restyle 2026-11-16).
export function ProjectHeader({
  workspace,
  project,
}: {
  workspace: string
  project: ProjectSummary
}) {
  const params = { workspace, project: project.key }
  return (
    <header className="flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link
          to="/w/$workspace"
          params={{ workspace }}
          className="text-muted-foreground no-underline hover:text-foreground hover:underline"
        >
          Projects
        </Link>
        <span aria-hidden> / </span>
        <span>{project.key}</span>
      </nav>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="min-w-0 text-display wrap-break-word">{project.name}</h1>
        <span className="font-mono text-sm text-muted-foreground">{project.key}</span>
        {project.latestRelease ? <VersionBadge name={project.latestRelease} /> : null}
      </div>
      <nav className="flex gap-6 overflow-x-auto border-b" aria-label="Project">
        <Link
          to="/w/$workspace/p/$project"
          params={params}
          activeOptions={{ exact: true }}
          className={tabClass}
        >
          Overview
        </Link>
        <Link to="/w/$workspace/p/$project/tasks" params={params} className={tabClass}>
          Tasks
        </Link>
        <Link to="/w/$workspace/p/$project/versions" params={params} className={tabClass}>
          Versions
        </Link>
        <Link to="/w/$workspace/p/$project/changelog" params={params} className={tabClass}>
          Changelog
        </Link>
        {can(project.myRole, 'project.settings') ? (
          <Link to="/w/$workspace/p/$project/settings" params={params} className={tabClass}>
            Settings
          </Link>
        ) : null}
      </nav>
    </header>
  )
}
