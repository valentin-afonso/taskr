import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

import { VersionBadge } from '#/features/projects/components/project-key-badge'
import type { ProjectSummary } from '#/features/projects/project.functions'
import { can } from '#/features/projects/project.rules'

const tabClass =
  'shrink-0 border-b-2 border-transparent py-2 text-sm whitespace-nowrap text-muted-foreground no-underline [-webkit-touch-callout:none] hover:text-foreground active:text-foreground data-[status=active]:border-foreground data-[status=active]:font-medium data-[status=active]:text-foreground'

// The project name, set large and heavy, is the one strong element of the interface: everything around it stays
// quiet (restyle 2026-11-16). The breadcrumb is in the page header of the app shell (2026-11-17).
export function ProjectHeader({
  workspace,
  project,
}: {
  workspace: string
  project: ProjectSummary
}) {
  const params = { workspace, project: project.key }
  // When the tabs scroll (phones), the active one is brought to the middle of the strip, e.g. Settings.
  const strip = useRef<HTMLElement>(null)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs again when the page (the active tab) changes.
  useEffect(() => {
    const nav = strip.current
    const active = nav?.querySelector<HTMLElement>('[data-status=active]')
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
  }, [pathname])
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="min-w-0 text-display wrap-break-word">{project.name}</h1>
        <span className="font-mono text-sm text-muted-foreground">{project.key}</span>
        {project.latestRelease ? <VersionBadge name={project.latestRelease} /> : null}
      </div>
      {/* Wider than a phone: the tabs scroll sideways, edge to edge, without a scrollbar (2026-11-18). The line under
          them is an inset shadow, which the 2 px border of the active tab covers (a border-b would be clipped by
          the scroll container). */}
      <nav
        ref={strip}
        data-slot="tab-strip"
        aria-label="Project"
        className="relative flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--border)] scrollbar-none max-md:-mx-(--page-gutter) max-md:px-(--page-gutter) [&::-webkit-scrollbar]:hidden"
      >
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
