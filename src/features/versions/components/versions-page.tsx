import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'

import { DateTime } from '#/components/date-time'
import { FormError } from '#/components/form-error'
import { Markdown } from '#/components/markdown'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { can, type ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { ReleaseDialog } from '#/features/versions/components/release-dialog'
import { VersionNotesForm } from '#/features/versions/components/version-notes-form'
import { VersionProgress } from '#/features/versions/components/version-progress'
import { VersionTargetDateForm } from '#/features/versions/components/version-target-date-form'
import {
  createVersion,
  deleteVersion,
  unreleaseVersion,
  updateVersion,
  type VersionRow,
} from '#/features/versions/version.functions'
import { suggestNextVersion } from '#/features/versions/version.rules'
import { semverSchema } from '#/features/versions/version.schemas'
import { formatMediumDay } from '#/lib/days'
import { useAction } from '#/lib/use-action'

type Mode = { id: string; kind: 'edit' | 'delete' | 'notes' | 'target' | 'unrelease' } | null

// Versions of the project, highest first (D-14). Admins create, renumber, annotate and delete planned versions
// (D-44, D-56, BR-051), release them (D-21) and unrelease them (BR-044). A released version is locked.
export function VersionsPage({
  projectRef,
  myRole,
  versions,
}: {
  projectRef: ProjectRef
  myRole: ProjectRole
  versions: VersionRow[]
}) {
  const canManage = can(myRole, 'version.manage')
  const { run, pending, error } = useAction()
  const [mode, setMode] = useState<Mode>(null)
  const [releasing, setReleasing] = useState<VersionRow | null>(null)
  const isMode = (v: VersionRow, kind: NonNullable<Mode>['kind']) =>
    mode?.id === v.id && mode.kind === kind

  return (
    <div className="flex flex-col gap-6">
      {canManage ? <AddVersionForm projectRef={projectRef} versions={versions} /> : null}
      <Card>
        <CardHeader>
          <CardTitle>Versions</CardTitle>
          <CardDescription>
            Tasks without a version stay in the backlog. A released version is locked, and its done
            tasks appear in the{' '}
            <Link
              to="/w/$workspace/p/$project/changelog"
              params={projectRef}
              className="underline underline-offset-2 hover:text-foreground"
            >
              changelog
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {versions.length > 0 ? (
            <ul className="divide-y">
              {versions.map((v) => (
                <li key={v.id} className="py-3">
                  {isMode(v, 'edit') ? (
                    <EditVersionForm
                      projectRef={projectRef}
                      version={v}
                      onDone={() => setMode(null)}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-medium">{v.name}</span>
                      <StatusBadge version={v} />
                      <VersionProgress done={v.doneCount} total={v.taskCount} />
                      {canManage ? (
                        <div className="ml-auto flex flex-wrap gap-1">
                          {isMode(v, 'delete') || isMode(v, 'unrelease') ? (
                            <>
                              <Button
                                variant={isMode(v, 'delete') ? 'destructive' : 'default'}
                                size="sm"
                                disabled={pending}
                                onClick={async () => {
                                  const data = { ...projectRef, versionId: v.id }
                                  await run(() =>
                                    isMode(v, 'delete')
                                      ? deleteVersion({ data })
                                      : unreleaseVersion({ data }),
                                  )
                                  setMode(null)
                                }}
                              >
                                {isMode(v, 'delete') ? 'Delete' : 'Unrelease'}
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setMode(null)}>
                                Cancel
                              </Button>
                            </>
                          ) : v.status === 'planned' ? (
                            <>
                              <Button size="sm" onClick={() => setReleasing(v)}>
                                Release
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMode({ id: v.id, kind: 'notes' })}
                              >
                                Notes
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMode({ id: v.id, kind: 'target' })}
                              >
                                Target date
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMode({ id: v.id, kind: 'edit' })}
                              >
                                Rename
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setMode({ id: v.id, kind: 'delete' })}
                              >
                                Delete
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setMode({ id: v.id, kind: 'unrelease' })}
                            >
                              Unrelease
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}
                  {isMode(v, 'delete') && v.taskCount > 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Its {v.taskCount} task{v.taskCount === 1 ? '' : 's'} will go back to the
                      backlog.
                    </p>
                  ) : null}
                  {isMode(v, 'unrelease') ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      The version becomes planned again: its tasks and notes can change, and it
                      leaves the public changelog until it is released again.
                    </p>
                  ) : null}
                  {isMode(v, 'target') ? (
                    <VersionTargetDateForm
                      projectRef={projectRef}
                      version={v}
                      onDone={() => setMode(null)}
                    />
                  ) : null}
                  {isMode(v, 'notes') ? (
                    <VersionNotesForm
                      projectRef={projectRef}
                      version={v}
                      onDone={() => setMode(null)}
                    />
                  ) : v.notes ? (
                    <Markdown className="mt-2 text-muted-foreground">{v.notes}</Markdown>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No versions yet.</p>
          )}
          <FormError message={error} />
        </CardContent>
      </Card>
      {releasing ? (
        <ReleaseDialog
          projectRef={projectRef}
          version={releasing}
          versions={versions}
          open
          onOpenChange={(open) => {
            if (!open) setReleasing(null)
          }}
        />
      ) : null}
    </div>
  )
}

function StatusBadge({ version }: { version: VersionRow }) {
  if (version.status === 'released') {
    return (
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-950 dark:text-green-300">
        Released
        {version.releasedAt ? (
          <>
            {' · '}
            <DateTime value={version.releasedAt} dateOnly />
          </>
        ) : null}
      </span>
    )
  }
  return (
    <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
      Planned
      {version.targetDate ? ` · target ${formatMediumDay(version.targetDate)}` : null}
    </span>
  )
}

function AddVersionForm({
  projectRef,
  versions,
}: {
  projectRef: ProjectRef
  versions: VersionRow[]
}) {
  const { run, pending, error, setError } = useAction()
  const suggestion = suggestNextVersion(versions)
  const [value, setValue] = useState<string | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = semverSchema.safeParse(value ?? suggestion)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Use MAJOR.MINOR.PATCH.')
      return
    }
    if (await run(() => createVersion({ data: { ...projectRef, version: value ?? suggestion } }))) {
      setValue(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New version</CardTitle>
        <CardDescription>
          Semantic versioning: MAJOR.MINOR.PATCH, for example 1.2.0.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-version">Version</Label>
              <Input
                id="new-version"
                value={value ?? suggestion}
                onChange={(e) => setValue(e.target.value)}
                maxLength={32}
                required
                className="w-40 font-mono"
              />
            </div>
            <Button type="submit" disabled={pending}>
              Add version
            </Button>
          </div>
          <FormError message={error} />
        </form>
      </CardContent>
    </Card>
  )
}

function EditVersionForm({
  projectRef,
  version,
  onDone,
}: {
  projectRef: ProjectRef
  version: VersionRow
  onDone: () => void
}) {
  const { run, pending, error, setError } = useAction()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get('version') ?? '')
    const parsed = semverSchema.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Use MAJOR.MINOR.PATCH.')
      return
    }
    const result = await run(() =>
      updateVersion({ data: { ...projectRef, versionId: version.id, version: value } }),
    )
    if (result) onDone()
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Label htmlFor={`version-${version.id}`} className="sr-only">
          Version
        </Label>
        <Input
          id={`version-${version.id}`}
          name="version"
          defaultValue={version.name}
          maxLength={32}
          required
          className="w-40 font-mono"
        />
        <Button type="submit" size="sm" disabled={pending}>
          Save
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
      <FormError message={error} />
    </form>
  )
}
