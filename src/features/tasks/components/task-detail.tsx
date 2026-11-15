import { useQueryClient } from '@tanstack/react-query'
import { Lock } from 'lucide-react'

import { DateTime } from '#/components/date-time'
import { FormError } from '#/components/form-error'
import { toast } from '#/components/toast'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import type { ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { CommentThread } from '#/features/tasks/components/comment-thread'
import { SubtaskList } from '#/features/tasks/components/subtask-list'
import { TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { TaskDescription } from '#/features/tasks/components/task-description'
import { TaskHistory } from '#/features/tasks/components/task-history'
import { TaskProperties } from '#/features/tasks/components/task-properties'
import {
  deleteTask,
  restoreTask,
  type TaskDetail as TaskDetailData,
  type TaskOptions,
  updateTask,
} from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { formatTaskKey, lockedTaskMessage, type TaskChanges } from '#/features/tasks/task.rules'
import { taskTitleSchema } from '#/features/tasks/task.schemas'
import { useQueryAction } from '#/lib/use-query-action'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

// Detail of a task: fields, description, sub-tasks, comments, history (F-11, F-25). Shown in the Sheet over the
// list (?task=42) and on the canonical page /tasks/42 (D-47). Changes are saved field by field.
export function TaskDetail({
  projectRef,
  projectKey,
  myRole,
  myName,
  task,
  options,
  onDeleted,
}: {
  projectRef: ProjectRef
  projectKey: string
  myRole: ProjectRole
  myName: string
  task: TaskDetailData
  options: TaskOptions
  onDeleted: () => void
}) {
  const queryClient = useQueryClient()
  const { run, pending, error } = useQueryAction()
  const invalidate = [taskKeys.all(projectRef)]
  const key = formatTaskKey(projectKey, task.number)

  const save = async (changes: TaskChanges) =>
    (await run(
      () => updateTask({ data: { ...projectRef, taskId: task.id, changes } }),
      invalidate,
    )) !== null

  // Soft delete with an "Undo" toast (D-22).
  async function onDelete() {
    const deleted = await run(
      () => deleteTask({ data: { ...projectRef, taskId: task.id } }),
      invalidate,
    )
    if (!deleted) return
    onDeleted()
    toast(`${key} deleted.`, {
      label: 'Undo',
      onClick: async () => {
        const restored = await restoreTask({ data: { ...projectRef, taskId: task.id } }).catch(
          () => null,
        )
        await queryClient.invalidateQueries({ queryKey: taskKeys.all(projectRef) })
        toast(restored?.ok ? `${key} restored.` : `${key} could not be restored.`)
      },
    })
  }

  return (
    <article className="@container flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-mono">{key}</span>
          <TaskTypeBadge type={task.type} />
          {task.completedAt ? (
            <span className="text-xs">
              Completed <DateTime value={task.completedAt} dateOnly />
            </span>
          ) : null}
        </div>
        <TitleEditor
          key={task.title}
          title={task.title}
          disabled={task.locked || pending}
          onSave={(title) => save({ title })}
        />
        {task.locked ? (
          <p className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <Lock className="size-4 shrink-0" aria-hidden />
            {lockedTaskMessage} Comments stay open.
          </p>
        ) : null}
        <FormError message={error} />
      </header>

      <div className="grid gap-8 @3xl:grid-cols-[1fr_15rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <Section title="Description">
            <TaskDescription
              description={task.description}
              disabled={task.locked}
              pending={pending}
              onSave={(description) => save({ description })}
            />
          </Section>
          <Section title="Sub-tasks">
            <SubtaskList projectRef={projectRef} task={task} disabled={task.locked} />
          </Section>
          <Section title="Comments">
            <CommentThread
              projectRef={projectRef}
              taskId={task.id}
              myRole={myRole}
              myName={myName}
            />
          </Section>
          <Section title="History">
            <TaskHistory events={task.events} options={options} />
          </Section>
        </div>

        <aside className="flex flex-col gap-6 @3xl:order-last">
          <TaskProperties
            task={task}
            options={options}
            disabled={task.locked || pending}
            onChange={save}
          />
          <div className="flex flex-col gap-2 border-t pt-4 text-xs text-muted-foreground">
            <span>
              Created by {task.authorName ?? 'a former member'},{' '}
              <DateTime value={task.createdAt} dateOnly />
            </span>
            {task.canDelete && !task.locked ? (
              <div>
                <Button variant="outline" size="sm" disabled={pending} onClick={onDelete}>
                  Delete task
                </Button>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </article>
  )
}

// The title is saved when the field loses focus (or on Enter), if it changed and is valid.
function TitleEditor({
  title,
  disabled,
  onSave,
}: {
  title: string
  disabled: boolean
  onSave: (title: string) => Promise<boolean>
}) {
  return (
    <Input
      defaultValue={title}
      maxLength={200}
      disabled={disabled}
      aria-label="Title"
      className="h-auto border-transparent px-1 text-xl font-semibold shadow-none hover:border-input md:text-xl"
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          e.currentTarget.value = title
          e.currentTarget.blur()
        }
      }}
      onBlur={async (e) => {
        const input = e.currentTarget
        const parsed = taskTitleSchema.safeParse(input.value)
        if (!parsed.success || parsed.data === title) {
          input.value = title
          return
        }
        if (!(await onSave(parsed.data))) input.value = title
      }}
    />
  )
}
