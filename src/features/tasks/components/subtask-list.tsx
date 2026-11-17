import { Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { FormError } from '#/components/form-error'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { SubtaskProgress } from '#/features/tasks/components/task-badges'
import { createSubtask, deleteSubtask, updateSubtask } from '#/features/tasks/subtask.functions'
import type { TaskDetail } from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { maxSubtasksPerTask } from '#/features/tasks/task.rules'
import { subtaskTitleSchema } from '#/features/tasks/task.schemas'
import { useQueryAction } from '#/lib/use-query-action'

// Checklist of the task (D-06) with its progress bar (BR-081).
export function SubtaskList({
  projectRef,
  task,
  disabled,
}: {
  projectRef: ProjectRef
  task: TaskDetail
  disabled: boolean
}) {
  const { run, pending, error, setError } = useQueryAction()
  const [editing, setEditing] = useState<string | null>(null)
  const done = task.subtasks.filter((s) => s.done).length
  const invalidate = [taskKeys.all(projectRef)]
  const data = <T extends object>(rest: T) => ({
    data: { ...projectRef, taskId: task.id, ...rest },
  })

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const parsed = subtaskTitleSchema.safeParse(new FormData(form).get('title'))
    if (!parsed.success) {
      setError('The title must be 1 to 200 characters long.')
      return
    }
    if (await run(() => createSubtask(data({ title: parsed.data })), invalidate)) form.reset()
  }

  async function onRename(subtaskId: string, title: string) {
    setEditing(null)
    const parsed = subtaskTitleSchema.safeParse(title)
    if (!parsed.success) return
    await run(() => updateSubtask(data({ subtaskId, title: parsed.data })), invalidate)
  }

  return (
    <div className="flex flex-col gap-3">
      <SubtaskProgress done={done} total={task.subtasks.length} />
      {task.subtasks.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {task.subtasks.map((s) => (
            <li key={s.id} className="group flex items-center gap-2">
              <input
                type="checkbox"
                checked={s.done}
                disabled={disabled || pending}
                aria-label={`Done: ${s.title}`}
                onChange={(e) => {
                  // Read now: the call runs later, once React has put the controlled box back to `s.done`.
                  const checked = e.target.checked
                  void run(
                    () => updateSubtask(data({ subtaskId: s.id, done: checked })),
                    invalidate,
                  )
                }}
                className="size-4 accent-foreground"
              />
              {editing === s.id ? (
                <Input
                  defaultValue={s.title}
                  maxLength={200}
                  autoFocus
                  aria-label="Sub-task title"
                  className="h-8"
                  onBlur={(e) => onRename(s.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                    if (e.key === 'Escape') setEditing(null)
                  }}
                />
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setEditing(s.id)}
                  className={`flex-1 text-left text-sm ${s.done ? 'text-muted-foreground line-through' : ''}`}
                >
                  {s.title}
                </button>
              )}
              {disabled ? null : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 opacity-60 group-hover:opacity-100"
                  disabled={pending}
                  onClick={() => run(() => deleteSubtask(data({ subtaskId: s.id })), invalidate)}
                >
                  <Trash2 className="size-3.5" />
                  <span className="sr-only">Delete sub-task {s.title}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {disabled || task.subtasks.length >= maxSubtasksPerTask ? null : (
        <form onSubmit={onAdd} className="flex gap-2">
          <Input
            name="title"
            maxLength={200}
            placeholder="Add a sub-task"
            aria-label="New sub-task"
            className="h-8"
          />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            Add
          </Button>
        </form>
      )}
      <FormError message={error} />
    </div>
  )
}
