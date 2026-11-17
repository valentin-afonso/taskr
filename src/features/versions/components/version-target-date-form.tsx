import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { VersionSheetFooter } from '#/features/versions/components/version-sheet'
import { updateVersionTargetDate, type VersionRow } from '#/features/versions/version.functions'
import { useAction } from '#/lib/use-action'

// Target date of a planned version (P-27 → D-60): where its milestone stands in the Gantt. In the Sheet of the
// versions page.
export function VersionTargetDateForm({
  projectRef,
  version,
  onDone,
}: {
  projectRef: ProjectRef
  version: VersionRow
  onDone: () => void
}) {
  const [value, setValue] = useState(version.targetDate ?? '')
  const { run, pending, error } = useAction()
  const id = `target-${version.id}`

  async function save(targetDate: string | null) {
    const result = await run(() =>
      updateVersionTargetDate({ data: { ...projectRef, versionId: version.id, targetDate } }),
    )
    if (result) onDone()
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save(value || null)
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3 px-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>Target date</Label>
        <Input
          id={id}
          type="date"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-44"
          autoFocus
        />
      </div>
      <FormError message={error} />
      <VersionSheetFooter>
        {version.targetDate ? (
          <Button
            type="button"
            variant="ghost"
            className="mr-auto"
            disabled={pending}
            onClick={() => void save(null)}
          >
            Remove date
          </Button>
        ) : null}
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save date'}
        </Button>
      </VersionSheetFooter>
    </form>
  )
}
