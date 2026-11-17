import { useSuspenseQuery } from '@tanstack/react-query'

import { UserAvatar } from '#/components/user-avatar'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { GanttChart } from '#/features/tasks/components/gantt/gantt-chart'
import { useScheduleTask } from '#/features/tasks/components/gantt/use-schedule-task'
import { TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { defaultGanttZoom, type GanttZoom } from '#/features/tasks/gantt.rules'
import type { Gantt, TaskOptions } from '#/features/tasks/task.functions'
import { ganttQuery } from '#/features/tasks/task.queries'
import { formatTaskKey } from '#/features/tasks/task.rules'
import { filtersOf, type TaskSearch } from '#/features/tasks/task.schemas'

// Gantt view (F-17, BR-141, P-05 → D-60): the dated tasks on a timeline, the others under "Unscheduled". Loaded
// lazily by the tasks page (P-24): the list and the board do not download it.
export function GanttView({
  projectRef,
  projectKey,
  options,
  search,
  canEdit,
  onZoomChange,
  onOpen,
}: {
  projectRef: ProjectRef
  projectKey: string
  options: TaskOptions
  search: TaskSearch
  canEdit: boolean
  onZoomChange: (zoom: GanttZoom) => void
  onOpen: (number: number) => void
}) {
  const filters = filtersOf(search)
  const { data: gantt } = useSuspenseQuery(ganttQuery(projectRef, filters))
  const schedule = useScheduleTask(projectRef)
  const filtered = Object.values(filters).some((v) => v !== undefined)

  return (
    <div className="flex flex-col gap-6">
      {gantt.tasks.length > 0 ? (
        <GanttChart
          tasks={gantt.tasks}
          milestones={gantt.milestones}
          today={gantt.today}
          zoom={search.zoom ?? defaultGanttZoom}
          projectKey={projectKey}
          options={options}
          canEdit={canEdit}
          onZoomChange={onZoomChange}
          onOpen={onOpen}
          onSchedule={schedule}
        />
      ) : (
        <p className="rounded-md border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          {filtered
            ? 'No task with dates matches these filters.'
            : 'No task has dates yet. Give a task a start or due date to place it on the timeline.'}
        </p>
      )}
      {gantt.hasMore ? (
        <p className="text-sm text-muted-foreground">
          Showing the {gantt.tasks.length} first tasks by date. Use the filters to see the others.
        </p>
      ) : null}
      {canEdit && gantt.tasks.length > 0 ? (
        <p className="-mt-4 text-xs text-muted-foreground">
          Drag a bar to move it, or its edges to change its dates. On a touch screen, open the task
          to change its dates.
        </p>
      ) : null}
      <UnscheduledTasks
        unscheduled={gantt.unscheduled}
        projectKey={projectKey}
        options={options}
        onOpen={onOpen}
      />
    </div>
  )
}

// BR-141: the tasks without any date, newest first.
function UnscheduledTasks({
  unscheduled,
  projectKey,
  options,
  onOpen,
}: {
  unscheduled: Gantt['unscheduled']
  projectKey: string
  options: TaskOptions
  onOpen: (number: number) => void
}) {
  if (unscheduled.total === 0) return null
  const people = new Map(options.people.map((p) => [p.userId, p.name]))

  return (
    <section aria-labelledby="unscheduled-heading" className="flex flex-col gap-2">
      <h2 id="unscheduled-heading" className="text-sm font-medium">
        Unscheduled <span className="text-muted-foreground">({unscheduled.total})</span>
      </h2>
      <p className="text-xs text-muted-foreground">
        Tasks without a start or due date. Open one to plan it.
      </p>
      <ul className="divide-y rounded-md border">
        {unscheduled.tasks.map((t) => {
          const assignee = t.assigneeId ? people.get(t.assigneeId) : undefined
          return (
            <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline"
                onClick={() => onOpen(t.number)}
              >
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {formatTaskKey(projectKey, t.number)}
                </span>
                <span className="truncate">{t.title}</span>
              </button>
              <TaskTypeBadge type={t.type} />
              {assignee ? <UserAvatar name={assignee} /> : null}
            </li>
          )
        })}
      </ul>
      {unscheduled.total > unscheduled.tasks.length ? (
        <p className="text-xs text-muted-foreground">
          Showing the {unscheduled.tasks.length} newest.
        </p>
      ) : null}
    </section>
  )
}
