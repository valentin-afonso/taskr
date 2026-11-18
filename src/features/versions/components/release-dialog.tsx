import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useId, useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { FormError } from '#/components/form-error'
import { MarkdownEditor } from '#/components/markdown-editor'
import { SelectField } from '#/components/select-field'
import { toast } from '#/components/toast'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { ReleasePreviewSkeleton } from '#/features/versions/components/versions-skeleton'
import {
  getReleasePreview,
  releaseVersion,
  type VersionRow,
} from '#/features/versions/version.functions'
import { defaultReleaseTarget, releaseTargets } from '#/features/versions/version.rules'
import { versionNotesMaxLength } from '#/features/versions/version.schemas'
import { isFailure } from '#/lib/action-result'
import { useAction } from '#/lib/use-action'
import { useDelayedLoading } from '#/lib/use-delayed-loading'

const backlog = 'backlog'

// Release window (D-21, BR-045, J-06): lists the unfinished tasks of the version and moves them to the next planned
// version (default) or to the backlog, then locks the version (D-14). The release notes (D-56) can be finished here.
export function ReleaseDialog({
  projectRef,
  version,
  versions,
  open,
  onOpenChange,
}: {
  projectRef: ProjectRef
  version: VersionRow
  versions: VersionRow[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Scrolls inside itself when taller than the screen (DialogContent). */}
      <DialogContent className="sm:max-w-xl">
        {open ? (
          <ReleaseForm
            projectRef={projectRef}
            version={version}
            versions={versions}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ReleaseForm({
  projectRef,
  version,
  versions,
  onDone,
}: {
  projectRef: ProjectRef
  version: VersionRow
  versions: VersionRow[]
  onDone: () => void
}) {
  const targets = releaseTargets(versions, version.id)
  const [moveTo, setMoveTo] = useState(defaultReleaseTarget(versions, version)?.id ?? backlog)
  const [notes, setNotes] = useState(version.notes)
  const { run, pending, error } = useAction()
  const selectId = useId()

  const preview = useQuery({
    queryKey: ['release-preview', projectRef.workspace, projectRef.project, version.id],
    queryFn: () => getReleasePreview({ data: { ...projectRef, versionId: version.id } }),
    staleTime: 0,
    gcTime: 0,
  })
  // Nothing while a fast preview loads, a skeleton for a slow one (2026-11-17).
  const slowPreview = useDelayedLoading(preview.isPending)
  const loaded = preview.data && !isFailure(preview.data) ? preview.data : null
  const targetName =
    moveTo === backlog ? 'the backlog' : (targets.find((t) => t.id === moveTo)?.name ?? '')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await run(() =>
      releaseVersion({
        data: {
          ...projectRef,
          versionId: version.id,
          moveTo: moveTo === backlog ? null : moveTo,
          notes,
        },
      }),
    )
    if (!result) return
    onDone()
    toast(
      result.moved > 0
        ? `${version.name} released. ${result.moved} unfinished task${result.moved === 1 ? '' : 's'} moved to ${targetName}.`
        : `${version.name} released.`,
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>
          Release <span className="font-mono">{version.name}</span>
        </DialogTitle>
        <DialogDescription>
          The version gets locked: its tasks can no longer change or move. Its done features, bug
          fixes and performance tasks appear in the changelog.
        </DialogDescription>
      </DialogHeader>

      <section aria-labelledby={`${selectId}-unfinished`} className="flex flex-col gap-3">
        <h3 id={`${selectId}-unfinished`} className="text-sm font-medium">
          Unfinished tasks
        </h3>
        {preview.isPending || slowPreview ? (
          slowPreview ? (
            <ReleasePreviewSkeleton />
          ) : null
        ) : preview.isError || !loaded ? (
          <FormError
            message={
              preview.data && isFailure(preview.data)
                ? preview.data.error
                : 'Could not load the tasks of this version. Try again.'
            }
          />
        ) : loaded.total === 0 ? (
          <p className="text-sm text-muted-foreground">Every task of this version is done.</p>
        ) : (
          <>
            <ul className="max-h-56 divide-y overflow-y-auto rounded-md border text-sm">
              {loaded.tasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {projectRef.project}-{t.number}
                  </span>
                  <TaskTypeBadge type={t.type} />
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                    <ColorDot color={t.statusColor} className="size-2" />
                    {t.statusName}
                  </span>
                </li>
              ))}
            </ul>
            {loaded.total > loaded.tasks.length ? (
              <p className="text-xs text-muted-foreground">
                And {loaded.total - loaded.tasks.length} more.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor={selectId}>
                Move these {loaded.total} task{loaded.total === 1 ? '' : 's'} to
              </Label>
              <SelectField
                id={selectId}
                value={moveTo}
                onValueChange={setMoveTo}
                options={[
                  ...targets.map((t) => ({ value: t.id, label: t.name })),
                  { value: backlog, label: 'Backlog (no version)' },
                ]}
              />
            </div>
          </>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Release notes</h3>
        <MarkdownEditor
          label="Release notes"
          value={notes}
          onChange={setNotes}
          maxLength={versionNotesMaxLength}
          placeholder="Optional. Shown at the top of this version in the changelog."
          rows={5}
        />
      </section>

      <FormError message={error} />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !loaded}>
          {pending ? 'Releasing…' : `Release ${version.name}`}
        </Button>
      </DialogFooter>
    </form>
  )
}
