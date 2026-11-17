import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { MarkdownEditor } from '#/components/markdown-editor'
import { Button } from '#/components/ui/button'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { VersionSheetFooter } from '#/features/versions/components/version-sheet'
import { updateVersionNotes, type VersionRow } from '#/features/versions/version.functions'
import { versionNotesMaxLength } from '#/features/versions/version.schemas'
import { useAction } from '#/lib/use-action'

// Release notes of a planned version (D-56), in Markdown, in the Sheet of the versions page. Once released they are
// locked with the version.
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
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3 px-4">
      <MarkdownEditor
        label={`Release notes of ${version.name}`}
        value={notes}
        onChange={setNotes}
        maxLength={versionNotesMaxLength}
        placeholder="Shown at the top of this version in the changelog."
        rows={12}
        autoFocus
      />
      <FormError message={error} />
      <VersionSheetFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save notes'}
        </Button>
      </VersionSheetFooter>
    </form>
  )
}
