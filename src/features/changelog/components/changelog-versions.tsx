import type { ReactNode } from 'react'

import { DateTime } from '#/components/date-time'
import { Markdown } from '#/components/markdown'
import type { ChangelogTask, ChangelogVersion } from '#/features/changelog/changelog.functions'
import type { ChangelogEntry } from '#/features/changelog/changelog.rules'
import { formatTaskKey } from '#/features/tasks/task.rules'

type Entry = ChangelogEntry<
  Pick<ChangelogVersion, 'id' | 'name' | 'status' | 'releasedAt' | 'notes'>,
  ChangelogTask
>

// Versions of a changelog (private and public pages): notes (D-56), then the done tasks under Features / Bug fixes /
// Performance (D-13). `level` is the heading level of a version, so the page keeps a correct outline. Each version
// has an anchor (#v1.2.0) to link to it.
export function ChangelogVersions({
  entries,
  projectKey,
  level,
  renderTitle = (task) => task.title,
}: {
  entries: Entry[]
  projectKey: string
  level: 2 | 3
  renderTitle?: (task: ChangelogTask) => ReactNode
}) {
  const VersionHeading = level === 2 ? 'h2' : 'h3'
  const SectionHeading = level === 2 ? 'h3' : 'h4'

  return (
    <ol className="flex flex-col">
      {entries.map(({ version, sections }) => {
        const anchor = `v${version.name}`
        return (
          <li key={version.id} className="border-t py-8 first:border-t-0 first:pt-2">
            <article
              aria-labelledby={anchor}
              className="grid gap-4 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-8"
            >
              <header className="flex flex-col gap-1 md:sticky md:top-6 md:self-start">
                <VersionHeading id={anchor} className="font-mono text-xl font-semibold">
                  <a href={`#${anchor}`} className="hover:underline">
                    {version.name}
                  </a>
                </VersionHeading>
                <span className="text-sm text-muted-foreground">
                  {version.releasedAt ? (
                    <DateTime value={version.releasedAt} dateOnly />
                  ) : (
                    'Not released yet'
                  )}
                </span>
              </header>
              <div className="flex min-w-0 flex-col gap-6">
                {version.notes ? <Markdown>{version.notes}</Markdown> : null}
                {sections.map((section) => (
                  <section key={section.type} className="flex flex-col gap-2">
                    <SectionHeading className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {section.title}
                    </SectionHeading>
                    <ul className="flex flex-col gap-1.5">
                      {section.tasks.map((task) => (
                        <li key={task.number} className="flex gap-3 text-sm">
                          <span className="w-16 shrink-0 pt-px font-mono text-xs text-muted-foreground">
                            {formatTaskKey(projectKey, task.number)}
                          </span>
                          <span className="min-w-0 break-words">{renderTitle(task)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
                {sections.length === 0 && !version.notes ? (
                  <p className="text-sm text-muted-foreground">
                    {version.status === 'released'
                      ? 'No notable changes.'
                      : 'Nothing done in this version yet.'}
                  </p>
                ) : null}
              </div>
            </article>
          </li>
        )
      })}
    </ol>
  )
}
