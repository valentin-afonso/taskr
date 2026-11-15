import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { ColorPicker } from '#/components/color-picker'
import { FormError } from '#/components/form-error'
import { NativeSelect } from '#/components/native-select'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import {
  createStatus,
  deleteStatus,
  moveStatus,
  type StatusRow,
  updateStatus,
} from '#/features/statuses/status.functions'
import {
  categoryLabels,
  neighborsAfterStep,
  type StatusCategory,
  statusCategories,
  transferTargets,
} from '#/features/statuses/status.rules'
import { createStatusSchema } from '#/features/statuses/status.schemas'
import { useAction } from '#/lib/use-action'

type Mode = { id: string; kind: 'edit' | 'delete' } | null

// Kanban columns (D-05): name, color, order, category. Only the category decides what "done" means (BR-103).
export function ColumnsCard({
  projectRef,
  statuses,
}: {
  projectRef: ProjectRef
  statuses: StatusRow[]
}) {
  const { run, pending, error } = useAction()
  const [mode, setMode] = useState<Mode>(null)

  async function move(id: string, direction: 'up' | 'down') {
    const neighbors = neighborsAfterStep(statuses, id, direction)
    if (!neighbors) return
    await run(() => moveStatus({ data: { ...projectRef, statusId: id, ...neighbors } }))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Columns</CardTitle>
        <CardDescription>
          The columns of the board. Their category tells Taskr when a task is done.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <ol className="divide-y">
          {statuses.map((s, index) => (
            <li key={s.id} className="py-3">
              {mode?.id === s.id && mode.kind === 'edit' ? (
                <EditColumnForm projectRef={projectRef} status={s} onDone={() => setMode(null)} />
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${s.name} up`}
                      disabled={pending || index === 0}
                      onClick={() => move(s.id, 'up')}
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${s.name} down`}
                      disabled={pending || index === statuses.length - 1}
                      onClick={() => move(s.id, 'down')}
                    >
                      <ArrowDownIcon />
                    </Button>
                  </div>
                  <ColorDot color={s.color} />
                  <span className="font-medium">{s.name}</span>
                  <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                    {categoryLabels[s.category]}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {s.taskCount} task{s.taskCount === 1 ? '' : 's'}
                  </span>
                  <div className="ml-auto flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMode({ id: s.id, kind: 'edit' })}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMode({ id: s.id, kind: 'delete' })}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              )}
              {mode?.id === s.id && mode.kind === 'delete' ? (
                <DeleteColumn
                  projectRef={projectRef}
                  status={s}
                  statuses={statuses}
                  onDone={() => setMode(null)}
                />
              ) : null}
            </li>
          ))}
        </ol>
        <FormError message={error} />
        <AddColumnForm projectRef={projectRef} />
      </CardContent>
    </Card>
  )
}

function CategorySelect({ id, defaultValue }: { id: string; defaultValue: StatusCategory }) {
  return (
    <NativeSelect id={id} name="category" defaultValue={defaultValue}>
      {statusCategories.map((c) => (
        <option key={c} value={c}>
          {categoryLabels[c]}
        </option>
      ))}
    </NativeSelect>
  )
}

function readColumnForm(form: HTMLFormElement) {
  const data = new FormData(form)
  return createStatusSchema.safeParse({
    name: data.get('name'),
    color: data.get('color'),
    category: data.get('category'),
  })
}

function AddColumnForm({ projectRef }: { projectRef: ProjectRef }) {
  const { run, pending, error, setError } = useAction()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const parsed = readColumnForm(formElement)
    if (!parsed.success) {
      setError('The name must be 1 to 32 characters long.')
      return
    }
    if (await run(() => createStatus({ data: { ...projectRef, ...parsed.data } }))) {
      formElement.reset()
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-md border bg-muted/40 p-4">
      <h3 className="text-sm font-medium">Add a column</h3>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="new-column-name">Name</Label>
          <Input id="new-column-name" name="name" maxLength={32} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-column-category">Category</Label>
          <CategorySelect id="new-column-category" defaultValue="todo" />
        </div>
      </div>
      <ColorPicker name="color" defaultValue="gray" />
      <FormError message={error} />
      <div>
        <Button type="submit" disabled={pending}>
          Add column
        </Button>
      </div>
    </form>
  )
}

function EditColumnForm({
  projectRef,
  status,
  onDone,
}: {
  projectRef: ProjectRef
  status: StatusRow
  onDone: () => void
}) {
  const { run, pending, error, setError } = useAction()

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = readColumnForm(event.currentTarget)
    if (!parsed.success) {
      setError('The name must be 1 to 32 characters long.')
      return
    }
    const result = await run(() =>
      updateStatus({ data: { ...projectRef, statusId: status.id, ...parsed.data } }),
    )
    if (result) onDone()
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor={`column-name-${status.id}`}>Name</Label>
          <Input
            id={`column-name-${status.id}`}
            name="name"
            defaultValue={status.name}
            maxLength={32}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`column-category-${status.id}`}>Category</Label>
          <CategorySelect id={`column-category-${status.id}`} defaultValue={status.category} />
        </div>
      </div>
      <ColorPicker name="color" defaultValue={status.color} />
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

// D-43: a column with tasks is emptied into another column of the same category (P-32), then deleted.
function DeleteColumn({
  projectRef,
  status,
  statuses,
  onDone,
}: {
  projectRef: ProjectRef
  status: StatusRow
  statuses: StatusRow[]
  onDone: () => void
}) {
  const { run, pending, error } = useAction()
  const targets = transferTargets(statuses, status.id)
  const [targetId, setTargetId] = useState(targets[0]?.id ?? '')
  const hasTasks = status.taskCount > 0
  const blocked = hasTasks && targets.length === 0

  async function onDelete() {
    const result = await run(() =>
      deleteStatus({
        data: { ...projectRef, statusId: status.id, targetId: targetId || null },
      }),
    )
    if (result) onDone()
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-md border border-destructive/40 p-3">
      {blocked ? (
        <p className="text-sm">
          This column holds tasks and is the only “{categoryLabels[status.category]}” column. Add
          another column of this category first, to move its tasks there.
        </p>
      ) : hasTasks || targets.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`column-target-${status.id}`}>
            {hasTasks ? 'Move its tasks to' : 'Move its tasks (if any) to'}
          </Label>
          <NativeSelect
            id={`column-target-${status.id}`}
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="max-w-64"
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : (
        <p className="text-sm">Delete the column “{status.name}”?</p>
      )}
      <FormError message={error} />
      <div className="flex gap-2">
        <Button variant="destructive" size="sm" disabled={pending || blocked} onClick={onDelete}>
          Delete column
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
