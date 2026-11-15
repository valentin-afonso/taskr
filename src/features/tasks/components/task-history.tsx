import { DateTime } from '#/components/date-time'
import type { TaskDetail, TaskOptions } from '#/features/tasks/task.functions'
import { describeTaskEvent, type HistoryLookup } from '#/features/tasks/task.rules'

// History of the task, newest first, from task_event (D-16, F-25). An event without an actor is a system change,
// e.g. the unassignment of someone who lost access to the project (D-42).
export function TaskHistory({
  events,
  options,
}: {
  events: TaskDetail['events']
  options: TaskOptions
}) {
  const lookup: HistoryLookup = {
    status: (id) => options.statuses.find((s) => s.id === id)?.name,
    version: (id) => options.versions.find((v) => v.id === id)?.name,
    user: (id) => options.people.find((p) => p.userId === id)?.name,
    tag: (id) => options.tags.find((t) => t.id === id)?.name,
  }
  return (
    <ol className="flex flex-col gap-2 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap gap-x-1 text-muted-foreground">
          <span className="font-medium text-foreground">{e.actorName ?? 'Taskr'}</span>
          <span>{describeTaskEvent(e, lookup)}</span>
          <span aria-hidden>·</span>
          <span className="text-xs leading-5">
            <DateTime value={e.createdAt} />
          </span>
        </li>
      ))}
    </ol>
  )
}
