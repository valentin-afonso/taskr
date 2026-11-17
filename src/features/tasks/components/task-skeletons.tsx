import { LoadingRegion, TextSkeleton } from '#/components/loading'
import { Skeleton } from '#/components/ui/skeleton'
import type { TaskView } from '#/features/tasks/task.schemas'

// Skeletons of the task views (2026-11-17). The router shows the page ones only when a load is slow
// (src/router.tsx); the others stand in for a query still in flight. Each one follows the layout of what it
// replaces, so that the content takes its place without a jump.

// The list (TaskTable): a bordered table, one line per task.
export function TaskListSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="flex gap-6 px-4 py-2.5">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="ml-auto h-3 w-16" />
      </div>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <div key={i} className="flex h-12 items-center gap-6 border-t px-4">
          <Skeleton className="h-3.5 w-14" />
          <Skeleton className={i % 3 === 0 ? 'h-3.5 w-1/2' : 'h-3.5 w-1/3'} />
          <Skeleton className="ml-auto hidden h-3.5 w-20 sm:block" />
          <Skeleton className="size-6 rounded-full" />
        </div>
      ))}
    </div>
  )
}

// The board (KanbanBoard): grey columns of cards.
export function KanbanSkeleton() {
  return (
    <div className="flex items-start gap-4 overflow-hidden pb-4">
      {[4, 3, 2, 3].map((cards, column) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders, never reordered.
          key={column}
          className="flex max-w-104 min-w-72 flex-1 basis-0 flex-col gap-2 rounded-lg bg-sunken p-2"
        >
          <Skeleton className="mx-1.5 my-2 h-4 w-24" />
          {Array.from({ length: cards }, (_, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders, never reordered.
              key={i}
              className="flex flex-col gap-2 rounded-md border bg-card p-3"
            >
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

// The Gantt (GanttView): its toolbar, then the labels on the left and the bars on the right.
export function GanttSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-8 w-56 rounded-md" />
      <div className="overflow-hidden rounded-lg border">
        <div className="h-12 border-b" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex h-10 items-center border-b last:border-b-0">
            <div className="flex w-36 shrink-0 items-center border-r px-4 sm:w-64">
              <Skeleton className="h-3.5 w-3/4" />
            </div>
            <Skeleton
              className="h-4 rounded-full"
              style={{ marginLeft: `${8 + ((i * 13) % 40)}%`, width: `${12 + ((i * 7) % 20)}%` }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

// The tasks page (TasksPage): the filters and the button, then the view of the URL.
export function TasksPageSkeleton({ view }: { view: TaskView }) {
  return (
    <LoadingRegion label="Loading the tasks" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-8 w-28 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>
      {view === 'kanban' ? (
        <KanbanSkeleton />
      ) : view === 'gantt' ? (
        <GanttSkeleton />
      ) : (
        <TaskListSkeleton />
      )}
    </LoadingRegion>
  )
}

// The detail of a task (TaskDetail): title, description and sub-tasks, then the properties on the side.
export function TaskDetailSkeleton() {
  return (
    <div className="@container flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-7 w-3/4" />
      </div>
      <div className="grid gap-8 @3xl:grid-cols-[1fr_15rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <TextSkeleton lines={4} />
          <TextSkeleton lines={2} />
        </div>
        <div className="flex flex-col gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-8 w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// The page of a task (TaskPage): the breadcrumb, then the detail.
export function TaskPageSkeleton() {
  return (
    <LoadingRegion label="Loading the task" className="flex flex-col gap-4">
      <Skeleton className="h-3.5 w-40" />
      <TaskDetailSkeleton />
    </LoadingRegion>
  )
}

// The comments of a task (CommentThread).
export function CommentsSkeleton() {
  return (
    <LoadingRegion label="Loading the comments" className="flex flex-col gap-3">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-2 rounded-md border p-3">
          <Skeleton className="h-3 w-32" />
          <TextSkeleton lines={2} />
        </div>
      ))}
    </LoadingRegion>
  )
}

// My tasks (D-68): the title, then groups of bordered lists.
export function MyTasksSkeleton() {
  return (
    <LoadingRegion label="Loading your tasks" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-3.5 w-72 max-w-full" />
      </div>
      {[2, 4].map((rows) => (
        <div key={rows} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <div className="divide-y rounded-lg border">
            {Array.from({ length: rows }, (_, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders, never reordered.
                key={i}
                className="flex h-13 items-center gap-4 px-4"
              >
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className={i % 2 === 0 ? 'h-3.5 w-1/2' : 'h-3.5 w-1/3'} />
                <Skeleton className="ml-auto hidden h-8 w-32 sm:block" />
                <Skeleton className="hidden h-3.5 w-16 sm:block" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </LoadingRegion>
  )
}
