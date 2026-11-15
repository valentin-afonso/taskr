import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { can, type ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import {
  createVersion,
  deleteVersion,
  updateVersion,
  type VersionRow,
} from '#/features/versions/version.functions'
import { suggestNextVersion } from '#/features/versions/version.rules'
import { semverSchema } from '#/features/versions/version.schemas'
import { useAction } from '#/lib/use-action'

type Mode = { id: string; kind: 'edit' | 'delete' } | null

// Versions of the project, highest first (D-14). Admins create, renumber and delete planned versions (D-44,
// BR-051); a released version is locked. Release and unrelease come with the changelog.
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

  return (
    <div className="flex flex-col gap-6">
      {canManage ? <AddVersionForm projectRef={projectRef} versions={versions} /> : null}
      <Card>
        <CardHeader>
          <CardTitle>Versions</CardTitle>
          <CardDescription>
            Tasks without a version stay in the backlog. A released version is locked.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {versions.length > 0 ? (
            <ul className="divide-y">
              {versions.map((v) => (
                <li key={v.id} className="py-3">
                  {mode?.id === v.id && mode.kind === 'edit' ? (
                    <EditVersionForm
                      projectRef={projectRef}
                      version={v}
                      onDone={() => setMode(null)}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-medium">{v.name}</span>
                      <StatusBadge version={v} />
                      <span className="text-sm text-muted-foreground">
                        {v.taskCount} task{v.taskCount === 1 ? '' : 's'}
                      </span>
                      {canManage && v.status === 'planned' ? (
                        <div className="ml-auto flex gap-1">
                          {mode?.id === v.id && mode.kind === 'delete' ? (
                            <>
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={pending}
                                onClick={async () => {
                                  await run(() =>
                                    deleteVersion({ data: { ...projectRef, versionId: v.id } }),
                                  )
                                  setMode(null)
                                }}
                              >
                                Delete
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setMode(null)}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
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
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}
                  {mode?.id === v.id && mode.kind === 'delete' && v.taskCount > 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Its {v.taskCount} task{v.taskCount === 1 ? '' : 's'} will go back to the
                      backlog.
                    </p>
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
    </div>
  )
}

function StatusBadge({ version }: { version: VersionRow }) {
  if (version.status === 'released') {
    return (
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800 dark:bg-green-950 dark:text-green-300">
        Released
        {version.releasedAt ? ` · ${new Date(version.releasedAt).toLocaleDateString()}` : null}
      </span>
    )
  }
  return (
    <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Planned</span>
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
