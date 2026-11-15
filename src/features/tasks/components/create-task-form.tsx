import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { MarkdownEditor } from '#/components/markdown-editor'
import { NativeSelect } from '#/components/native-select'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { createTask, type TaskOptions } from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { taskTypeLabels, taskTypes } from '#/features/tasks/task.rules'
import { createTaskSchema } from '#/features/tasks/task.schemas'
import { useQueryAction } from '#/lib/use-query-action'

// New task: the essentials. Tags, dates and sub-tasks are set in the detail that opens right after (J-05).
// A task without a version goes to the backlog (D-01); released versions are not offered (D-14).
export function CreateTaskForm({
  projectRef,
  options,
  defaultStatusId,
  onCreated,
  onCancel,
}: {
  projectRef: ProjectRef
  options: TaskOptions
  // The column whose "+" was used on the board; the first column otherwise.
  defaultStatusId?: string
  onCreated: (number: number) => void
  onCancel: () => void
}) {
  const { run, pending, error, setError } = useQueryAction()
  const [description, setDescription] = useState('')
  const plannedVersions = options.versions.filter((v) => v.status === 'planned')
  const assignable = options.people.filter((p) => p.canBeAssigned)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const parsed = createTaskSchema.safeParse({
      title: form.get('title'),
      type: form.get('type'),
      statusId: form.get('statusId'),
      versionId: form.get('versionId') || null,
      assigneeId: form.get('assigneeId') || null,
      description,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the form.')
      return
    }
    const result = await run(
      () => createTask({ data: { ...projectRef, ...parsed.data } }),
      [taskKeys.all(projectRef)],
    )
    if (result) onCreated(result.number)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New task</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-task-title">Title</Label>
            <Input id="new-task-title" name="title" maxLength={200} required autoFocus />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-task-type">Type</Label>
              <NativeSelect id="new-task-type" name="type" defaultValue="feat">
                {taskTypes.map((t) => (
                  <option key={t} value={t}>
                    {t} · {taskTypeLabels[t]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-task-status">Status</Label>
              <NativeSelect
                id="new-task-status"
                name="statusId"
                defaultValue={defaultStatusId ?? options.statuses[0]?.id}
              >
                {options.statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-task-version">Version</Label>
              <NativeSelect id="new-task-version" name="versionId" defaultValue="">
                <option value="">Backlog (no version)</option>
                {plannedVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-task-assignee">Assignee</Label>
              <NativeSelect id="new-task-assignee" name="assigneeId" defaultValue="">
                <option value="">Unassigned</option>
                {assignable.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <MarkdownEditor
            label="Description"
            value={description}
            onChange={setDescription}
            maxLength={20_000}
            placeholder="Description (optional, Markdown)"
            rows={4}
          />
          <FormError message={error} />
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              Create task
            </Button>
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
