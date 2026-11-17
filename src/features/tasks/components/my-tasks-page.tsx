import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { FormError } from '#/components/form-error'
import { SelectField } from '#/components/select-field'
import { toast } from '#/components/toast'
import { SubtaskProgress, TaskTypeBadge } from '#/features/tasks/components/task-badges'
import type { MyTaskRow, MyTasks } from '#/features/tasks/my-tasks.functions'
import {
  groupMyTasks,
  type MyTaskGroup,
  myTaskGroupLabels,
  myTaskGroupOf,
} from '#/features/tasks/my-tasks.rules'
import { updateTask } from '#/features/tasks/task.functions'
import { myTasksQuery, taskKeys } from '#/features/tasks/task.queries'
import { formatTaskKey, lockedTaskMessage } from '#/features/tasks/task.rules'
import { type Day, formatShortDay } from '#/lib/days'
import { useQueryAction } from '#/lib/use-query-action'
import { cn } from '#/lib/utils'

type Status = MyTasks['statuses'][number]

// A task moved to done on this page: it stays where it was, struck through, until the next load (D-68), so the
// list does not jump under the pointer. Kept with its row as it was, since the refetched list no longer has it.
type DoneHere = { row: MyTaskRow; group: MyTaskGroup }

// My tasks (D-68): the open tasks assigned to the viewer in the workspace, in groups by due date (Overdue, In
// progress, Today, Next 7 days, Later, No due date), filtered by project from the URL. The status is changed in
// place with the select of the list view; the title opens the task in its project.
export function MyTasksPage({
  workspace,
  project,
  onProjectChange,
}: {
  workspace: string
  project: string | undefined
  onProjectChange: (project: string | undefined) => void
}) {
  const { data } = useSuspenseQuery(myTasksQuery(workspace))
  const { run, pending, error } = useQueryAction()
  const [doneHere, setDoneHere] = useState<Map<string, DoneHere>>(() => new Map())

  const statusesOf = useMemo(() => {
    const byProject = new Map<string, Status[]>()
    for (const s of data.statuses)
      byProject.set(s.projectId, [...(byProject.get(s.projectId) ?? []), s])
    return byProject
  }, [data.statuses])

  // The fetched tasks, plus those completed here that the refetch dropped, with their status as changed here.
  const rows = useMemo(() => {
    const live = new Set(data.tasks.map((t) => t.id))
    return [
      ...data.tasks,
      ...[...doneHere.values()].filter((d) => !live.has(d.row.id)).map((d) => d.row),
    ]
  }, [data.tasks, doneHere])

  // Projects of the filter: those with at least one task here, with their count.
  const projects = useMemo(() => {
    const counts = new Map<string, { key: string; name: string; count: number }>()
    for (const t of data.tasks) {
      const entry = counts.get(t.projectKey) ?? { key: t.projectKey, name: t.projectName, count: 0 }
      counts.set(t.projectKey, { ...entry, count: entry.count + 1 })
    }
    return [...counts.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [data.tasks])

  const shown = project ? rows.filter((t) => t.projectKey === project) : rows
  const groups = groupMyTasks(
    shown,
    data.today,
    (t) => doneHere.get(t.id)?.group ?? myTaskGroupOf(t, data.today),
  )

  async function changeStatus(task: MyTaskRow, statusId: string) {
    const status = statusesOf.get(task.projectId)?.find((s) => s.id === statusId)
    if (!status) return
    const toDone = status.category === 'done'
    const group = doneHere.get(task.id)?.group ?? myTaskGroupOf(task, data.today)
    const keep = (row: MyTaskRow | null) =>
      setDoneHere((current) => {
        const next = new Map(current)
        if (row) next.set(task.id, { row, group })
        else next.delete(task.id)
        return next
      })
    // Kept before the call: the refetch that follows it no longer has the task.
    if (toDone) keep({ ...task, statusId, category: status.category })
    const ref = { workspace, project: task.projectKey }
    const result = await run(
      () => updateTask({ data: { ...ref, taskId: task.id, changes: { statusId } } }),
      // The views of the project too: they may be in the cache.
      [taskKeys.all(ref)],
    )
    if (result === null) {
      if (toDone) keep(doneHere.get(task.id)?.row ?? null)
      return
    }
    if (toDone) toast(`${formatTaskKey(task.projectKey, task.number)} moved to ${status.name}.`)
    else keep(null)
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">My tasks</h1>
          <p className="text-sm text-muted-foreground">
            Open tasks assigned to you in this workspace, by due date.
          </p>
        </div>
        {projects.length > 1 || project ? (
          <SelectField
            aria-label="Project"
            size="sm"
            className="w-56 max-w-full"
            value={project ?? ''}
            onValueChange={(value) => onProjectChange(value || undefined)}
            options={[
              { value: '', label: 'All projects' },
              ...projects.map((p) => ({ value: p.key, label: `${p.name} (${p.count})` })),
            ]}
          />
        ) : null}
      </div>

      <FormError message={error} />

      {groups.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {project
            ? 'Nothing assigned to you in this project.'
            : 'Nothing assigned to you. The tasks assigned to you in the projects of this workspace show up here.'}
        </p>
      ) : (
        groups.map(({ group, tasks }) => (
          <section
            key={group}
            aria-labelledby={`my-tasks-${group}`}
            className="flex flex-col gap-2"
          >
            <h2
              id={`my-tasks-${group}`}
              className="flex items-baseline gap-2 text-sm font-semibold"
            >
              {myTaskGroupLabels[group]}
              <span className="font-normal text-muted-foreground">{tasks.length}</span>
            </h2>
            <ul className="divide-y rounded-lg border">
              {tasks.map((task) => (
                <MyTaskItem
                  key={task.id}
                  workspace={workspace}
                  task={task}
                  today={data.today}
                  done={doneHere.has(task.id)}
                  statuses={statusesOf.get(task.projectId) ?? []}
                  pending={pending}
                  onStatusChange={(statusId) => changeStatus(task, statusId)}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      {data.hasMore ? (
        <p className="text-sm text-muted-foreground">
          Only the first {data.tasks.length} tasks are shown, the soonest due first.
        </p>
      ) : null}
    </section>
  )
}

function MyTaskItem({
  workspace,
  task,
  today,
  done,
  statuses,
  pending,
  onStatusChange,
}: {
  workspace: string
  task: MyTaskRow
  today: Day
  done: boolean
  statuses: Status[]
  pending: boolean
  onStatusChange: (statusId: string) => void
}) {
  const key = formatTaskKey(task.projectKey, task.number)
  const status = statuses.find((s) => s.id === task.statusId)
  const overdue = !done && task.dueDate !== null && task.dueDate < today

  return (
    // One line on a wide screen; on a narrow one, the status and the dates wrap under the title (reflow, D-64).
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{key}</span>
        <Link
          to="/w/$workspace/p/$project/tasks"
          params={{ workspace, project: task.projectKey }}
          search={{ task: task.number }}
          className={cn(
            'min-w-0 truncate font-medium hover:underline',
            done && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </Link>
        {done ? <span className="sr-only">(done)</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <TaskTypeBadge type={task.type} />
        <SubtaskProgress done={task.subtaskDone} total={task.subtaskCount} />
        {task.locked ? (
          <span
            title={lockedTaskMessage}
            className="flex h-8 items-center gap-2 text-sm text-muted-foreground"
          >
            <ColorDot color={status?.color ?? 'gray'} />
            {status?.name ?? 'Unknown column'}
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <ColorDot color={status?.color ?? 'gray'} />
            <SelectField
              aria-label={`Status of ${key}`}
              value={task.statusId}
              disabled={pending}
              onValueChange={onStatusChange}
              size="sm"
              options={statuses.map((s) => ({ value: s.id, label: s.name }))}
            />
          </span>
        )}
        <span
          className={cn(
            'w-24 text-xs',
            // No red for lateness (D-66: red is for destructive actions): black and bold.
            overdue ? 'font-semibold text-foreground' : 'text-muted-foreground',
          )}
        >
          {task.dueDate ? (
            <>
              <span className="sr-only">Due </span>
              {task.dueDate === today ? 'Today' : formatShortDay(task.dueDate)}
            </>
          ) : (
            'No due date'
          )}
        </span>
      </div>
    </li>
  )
}
