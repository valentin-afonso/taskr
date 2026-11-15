import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { MarkdownEditor } from '#/components/markdown-editor'
import { Button } from '#/components/ui/button'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { updateVersionNotes, type VersionRow } from '#/features/versions/version.functions'
import { versionNotesMaxLength } from '#/features/versions/version.schemas'
import { useAction } from '#/lib/use-action'

// Release notes of a planned version (D-56), in Markdown. Once released they are locked with the version.
export function VersionNotesForm({
  projectRef,
  version,
  onDone,
}: {
  projectRef: ProjectRef
  version: VersionRow
  onDone: () => void
}) {
  const [notes, setNotes] = useState(version.notes)
  const { run, pending, error } = useAction()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await run(() =>
      updateVersionNotes({ data: { ...projectRef, versionId: version.id, notes } }),
    )
    if (result) onDone()
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-2">
      <MarkdownEditor
        label={`Release notes of ${version.name}`}
        value={notes}
        onChange={setNotes}
        maxLength={versionNotesMaxLength}
        placeholder="Shown at the top of this version in the changelog."
        rows={5}
        autoFocus
      />
      <FormError message={error} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Saving…' : 'Save notes'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
