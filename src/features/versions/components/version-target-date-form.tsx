import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { updateVersionTargetDate, type VersionRow } from '#/features/versions/version.functions'
import { useAction } from '#/lib/use-action'

// Target date of a planned version (P-27 → D-60): where its milestone stands in the Gantt.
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
    <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor={id}>Target date of {version.name}</Label>
          <Input
            id={id}
            type="date"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-44"
            autoFocus
          />
        </div>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
        {version.targetDate ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => void save(null)}
          >
            Remove
          </Button>
        ) : null}
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Shown as a milestone in the Gantt view.</p>
      <FormError message={error} />
    </form>
  )
}
