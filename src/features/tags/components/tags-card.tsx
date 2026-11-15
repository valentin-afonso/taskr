import { type FormEvent, useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { ColorPicker } from '#/components/color-picker'
import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { createTag, deleteTag, type TagRow, updateTag } from '#/features/tags/tag.functions'
import { createTagSchema } from '#/features/tags/tag.schemas'
import { useAction } from '#/lib/use-action'

type Mode = { id: string; kind: 'edit' | 'delete' } | null

function readTagForm(form: HTMLFormElement) {
  const data = new FormData(form)
  return createTagSchema.safeParse({ name: data.get('name'), color: data.get('color') })
}

// Project tags, managed by project admins (D-17, BR-070).
export function TagsCard({ projectRef, tags }: { projectRef: ProjectRef; tags: TagRow[] }) {
  const { run, pending, error } = useAction()
  const [mode, setMode] = useState<Mode>(null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tags</CardTitle>
        <CardDescription>Labels that members can put on the tasks of this project.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {tags.length > 0 ? (
          <ul className="divide-y">
            {tags.map((t) => (
              <li key={t.id} className="py-3">
                {mode?.id === t.id && mode.kind === 'edit' ? (
                  <EditTagForm projectRef={projectRef} tag={t} onDone={() => setMode(null)} />
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <ColorDot color={t.color} />
                    <span className="font-medium">{t.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {t.taskCount} task{t.taskCount === 1 ? '' : 's'}
                    </span>
                    <div className="ml-auto flex gap-1">
                      {mode?.id === t.id && mode.kind === 'delete' ? (
                        <>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={pending}
                            onClick={async () => {
                              await run(() => deleteTag({ data: { ...projectRef, tagId: t.id } }))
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
                            onClick={() => setMode({ id: t.id, kind: 'edit' })}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setMode({ id: t.id, kind: 'delete' })}
                          >
                            Delete
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No tags yet.</p>
        )}
        {mode?.kind === 'delete' ? (
          <p className="text-sm text-muted-foreground">
            Deleting a tag removes it from every task.
          </p>
        ) : null}
        <FormError message={error} />
        <AddTagForm projectRef={projectRef} />
      </CardContent>
    </Card>
  )
}

function AddTagForm({ projectRef }: { projectRef: ProjectRef }) {
  const { run, pending, error, setError } = useAction()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const parsed = readTagForm(formElement)
    if (!parsed.success) {
      setError('The name must be 1 to 32 characters long.')
      return
    }
    if (await run(() => createTag({ data: { ...projectRef, ...parsed.data } }))) {
      formElement.reset()
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-md border bg-muted/40 p-4">
      <h3 className="text-sm font-medium">Add a tag</h3>
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-tag-name">Name</Label>
        <Input id="new-tag-name" name="name" maxLength={32} required className="max-w-72" />
      </div>
      <ColorPicker name="color" defaultValue="blue" />
      <FormError message={error} />
      <div>
        <Button type="submit" disabled={pending}>
          Add tag
        </Button>
      </div>
    </form>
  )
}

function EditTagForm({
  projectRef,
  tag,
  onDone,
}: {
  projectRef: ProjectRef
  tag: TagRow
  onDone: () => void
}) {
  const { run, pending, error, setError } = useAction()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = readTagForm(event.currentTarget)
    if (!parsed.success) {
      setError('The name must be 1 to 32 characters long.')
      return
    }
    if (await run(() => updateTag({ data: { ...projectRef, tagId: tag.id, ...parsed.data } }))) {
      onDone()
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`tag-name-${tag.id}`}>Name</Label>
        <Input
          id={`tag-name-${tag.id}`}
          name="name"
          defaultValue={tag.name}
          maxLength={32}
          required
          className="max-w-72"
        />
      </div>
      <ColorPicker name="color" defaultValue={tag.color} />
      <FormError message={error} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          Save
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
