import { Link } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { DateTime } from '#/components/date-time'
import { FormError } from '#/components/form-error'
import { Markdown } from '#/components/markdown'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/components/ui/tooltip'
import { can, type ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { ReleaseDialog } from '#/features/versions/components/release-dialog'
import { VersionNotesForm } from '#/features/versions/components/version-notes-form'
import { VersionProgress } from '#/features/versions/components/version-progress'
import { VersionRenameForm } from '#/features/versions/components/version-rename-form'
import { VersionSheet } from '#/features/versions/components/version-sheet'
import { VersionTargetDateForm } from '#/features/versions/components/version-target-date-form'
import {
  createVersion,
  deleteVersion,
  unreleaseVersion,
  type VersionRow,
} from '#/features/versions/version.functions'
import { suggestNextVersion } from '#/features/versions/version.rules'
import { semverSchema } from '#/features/versions/version.schemas'
import { formatMediumDay } from '#/lib/days'
import { useAction } from '#/lib/use-action'

// Confirmation asked below a version before deleting or unreleasing it.
type Confirm = { id: string; kind: 'delete' | 'unrelease' } | null
type SheetKind = 'notes' | 'target' | 'rename'

// Versions of the project, highest first (D-14). Admins create, renumber, annotate and delete planned versions
// (D-44, D-56, BR-051), release them (D-21) and unrelease them (BR-044) with a switch. A released version is locked.
// The notes, target date and rename forms open in a Sheet (2026-11-17).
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
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [releasing, setReleasing] = useState<VersionRow | null>(null)
  // The Sheet keeps its version and form while it slides out; `open` alone closes it.
  const [sheet, setSheet] = useState<{ version: VersionRow; kind: SheetKind } | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const isConfirm = (v: VersionRow, kind: NonNullable<Confirm>['kind']) =>
    confirm?.id === v.id && confirm.kind === kind
  const openSheet = (version: VersionRow, kind: SheetKind) => {
    setConfirm(null)
    setSheet({ version, kind })
    setSheetOpen(true)
  }
  const closeSheet = () => setSheetOpen(false)

  async function onConfirm(v: VersionRow) {
    const data = { ...projectRef, versionId: v.id }
    await run(() => (isConfirm(v, 'delete') ? deleteVersion({ data }) : unreleaseVersion({ data })))
    setConfirm(null)
  }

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
              {versions.map((v) => {
                const released = v.status === 'released'
                const switchId = `released-${v.id}`
                return (
                  <li key={v.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-medium">{v.name}</span>
                      <StatusBadge version={v} />
                      <VersionProgress done={v.doneCount} total={v.taskCount} />
                      {canManage ? (
                        <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                          {released ? null : (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openSheet(v, 'notes')}
                              >
                                Notes
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openSheet(v, 'target')}
                              >
                                Target date
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openSheet(v, 'rename')}
                              >
                                Rename
                              </Button>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Delete ${v.name}`}
                                    className="text-muted-foreground hover:text-destructive"
                                    onClick={() => setConfirm({ id: v.id, kind: 'delete' })}
                                  >
                                    <Trash2 aria-hidden />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Delete version</TooltipContent>
                              </Tooltip>
                            </>
                          )}
                          {/* Switches line up on the right edge, whatever the actions before them. */}
                          <div className="ml-2 flex h-8 items-center gap-2 border-l pl-3">
                            <Switch
                              id={switchId}
                              // Shows the change asked while it waits for the release window or the confirmation.
                              checked={
                                released ? !isConfirm(v, 'unrelease') : releasing?.id === v.id
                              }
                              disabled={pending}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setConfirm(null)
                                  setReleasing(v)
                                } else {
                                  setConfirm({ id: v.id, kind: 'unrelease' })
                                }
                              }}
                            />
                            <Label htmlFor={switchId} className="font-normal">
                              Released<span className="sr-only"> {v.name}</span>
                            </Label>
                          </div>
                        </div>
                      ) : null}
                    </div>
                    {isConfirm(v, 'delete') || isConfirm(v, 'unrelease') ? (
                      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border bg-sunken px-3 py-2">
                        <p className="min-w-0 flex-1 text-sm">
                          {isConfirm(v, 'delete') ? (
                            <>
                              Delete <span className="font-mono">{v.name}</span>?
                              {v.taskCount > 0
                                ? ` Its ${v.taskCount} task${v.taskCount === 1 ? '' : 's'} will go back to the backlog.`
                                : null}
                            </>
                          ) : (
                            <>
                              Unrelease <span className="font-mono">{v.name}</span>? It becomes
                              planned again: its tasks and notes can change, and it leaves the
                              public changelog until it is released again.
                            </>
                          )}
                        </p>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>
                            Cancel
                          </Button>
                          <Button
                            variant={isConfirm(v, 'delete') ? 'destructive' : 'default'}
                            size="sm"
                            disabled={pending}
                            onClick={() => void onConfirm(v)}
                          >
                            {isConfirm(v, 'delete') ? 'Delete' : 'Unrelease'}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    {v.notes ? (
                      <Markdown className="mt-2 text-muted-foreground">{v.notes}</Markdown>
                    ) : null}
                  </li>
                )
              })}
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
      {sheet ? (
        <VersionSheet
          open={sheetOpen}
          onOpenChange={(open) => {
            if (!open) closeSheet()
          }}
          {...sheetText(sheet.version, sheet.kind)}
        >
          {sheet.kind === 'notes' ? (
            <VersionNotesForm projectRef={projectRef} version={sheet.version} onDone={closeSheet} />
          ) : sheet.kind === 'target' ? (
            <VersionTargetDateForm
              projectRef={projectRef}
              version={sheet.version}
              onDone={closeSheet}
            />
          ) : (
            <VersionRenameForm
              projectRef={projectRef}
              version={sheet.version}
              onDone={closeSheet}
            />
          )}
        </VersionSheet>
      ) : null}
    </div>
  )
}

function sheetText(version: VersionRow, kind: SheetKind) {
  const name = <span className="font-mono">{version.name}</span>
  switch (kind) {
    case 'notes':
      return {
        title: <>Release notes of {name}</>,
        description: 'Shown at the top of this version in the changelog. Markdown is supported.',
      }
    case 'target':
      return {
        title: <>Target date of {name}</>,
        description: 'Shown as a milestone in the Gantt view.',
      }
    case 'rename':
      return {
        title: <>Rename {name}</>,
        description: 'Semantic versioning: MAJOR.MINOR.PATCH, for example 1.2.0.',
      }
  }
}

function StatusBadge({ version }: { version: VersionRow }) {
  if (version.status === 'released') {
    return (
      <span className="rounded-sm bg-foreground px-1.5 py-px text-xs text-background">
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
    <span className="rounded-sm border px-1.5 py-px text-xs text-muted-foreground">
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
