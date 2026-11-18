import { Link } from '@tanstack/react-router'

import { Logo } from '#/components/logo'
import type { PublicChangelog } from '#/features/changelog/changelog.functions'
import { ChangelogVersions } from '#/features/changelog/components/changelog-versions'
import { ProjectKeyBadge, VersionBadge } from '#/features/projects/components/project-key-badge'

// Public changelog (F-20, D-15): readable without an account, released versions only (D-56). Nothing on this page
// depends on the viewer, so a shared cache can keep it (C-05 → D-56).
export function PublicChangelogPage({ changelog }: { changelog: PublicChangelog }) {
  const { project, released } = changelog
  const latest = released[0]?.version.name

  return (
    // Safe areas of a phone (2026-11-18): the page goes edge to edge, its content stays clear of the notch.
    <div className="min-h-svh bg-background pt-(--safe-top) pr-(--safe-right) pb-(--safe-bottom) pl-(--safe-left)">
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-12 sm:py-16"
      >
        <header className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{project.workspaceName}</p>
          <div className="flex flex-wrap items-center gap-3">
            <ProjectKeyBadge projectKey={project.key} className="text-sm" />
            <h1 className="text-3xl font-semibold tracking-tight">{project.name} changelog</h1>
            {latest ? <VersionBadge name={latest} /> : null}
          </div>
          <p className="text-muted-foreground">
            New features, bug fixes and performance improvements in each release.
          </p>
        </header>

        {released.length > 0 ? (
          <ChangelogVersions entries={released} projectKey={project.key} level={2} />
        ) : (
          <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
            No release yet.
          </p>
        )}

        <footer className="border-t pt-6 text-sm text-muted-foreground">
          Made with{' '}
          <Link
            to="/"
            className="inline-flex items-center gap-1 align-middle font-medium underline underline-offset-2 hover:text-foreground"
          >
            <Logo className="size-4" />
            Taskr
          </Link>
        </footer>
      </main>
    </div>
  )
}
