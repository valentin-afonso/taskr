import type { FormEvent } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { VersionSheetFooter } from '#/features/versions/components/version-sheet'
import { updateVersion, type VersionRow } from '#/features/versions/version.functions'
import { semverSchema } from '#/features/versions/version.schemas'
import { useAction } from '#/lib/use-action'

// Renumbers a planned version (D-44), in the Sheet of the versions page. A released one is locked (D-14).
export function VersionRenameForm({
  projectRef,
  version,
  onDone,
}: {
  projectRef: ProjectRef
  version: VersionRow
  onDone: () => void
}) {
  const { run, pending, error, setError } = useAction()
  const id = `version-${version.id}`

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
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3 px-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>Version</Label>
        <Input
          id={id}
          name="version"
          defaultValue={version.name}
          maxLength={32}
          required
          className="w-40 font-mono"
          autoFocus
        />
      </div>
      <FormError message={error} />
      <VersionSheetFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Renaming…' : 'Rename'}
        </Button>
      </VersionSheetFooter>
    </form>
  )
}
