import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'

import { LoadingRegion } from '#/components/loading'
import { SelectField } from '#/components/select-field'
import { Button } from '#/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet'
import { can, type ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { CreateTaskForm } from '#/features/tasks/components/create-task-form'
import { KanbanBoard } from '#/features/tasks/components/kanban/kanban-board'
import { TaskDetail } from '#/features/tasks/components/task-detail'
import { TaskFiltersBar } from '#/features/tasks/components/task-filters'
import { GanttSkeleton, TaskDetailSkeleton } from '#/features/tasks/components/task-skeletons'
import { type TaskGrouping, TaskTable } from '#/features/tasks/components/task-table'
import { defaultGanttZoom } from '#/features/tasks/gantt.rules'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { taskListQuery, taskOptionsQuery, taskQuery } from '#/features/tasks/task.queries'
import { formatTaskKey } from '#/features/tasks/task.rules'
import { filtersOf, type TaskSearch, type TaskView } from '#/features/tasks/task.schemas'
import { useDelayedLoading } from '#/lib/use-delayed-loading'

// Loaded on demand (P-24): the list and the board do not download the Gantt. The loader of /tasks preloads it for
// the Gantt view, and once loaded it renders at once: React.lazy alone would suspend once more and show its
// fallback for a frame (2026-11-17).
let loadedGanttView:
  | typeof import('#/features/tasks/components/gantt/gantt-view').GanttView
  | undefined
export const preloadGanttView = () =>
  import('#/features/tasks/components/gantt/gantt-view').then((m) => {
    loadedGanttView = m.GanttView
    return m
  })
const LazyGanttView = lazy(() => preloadGanttView().then((m) => ({ default: m.GanttView })))

// Tasks of the project (J-05): list, kanban and Gantt views sharing the filters of the URL (P-06 → D-52, BR-143),
// creation, and the detail in a Sheet (?task=42, D-47).
export function TasksPage({
  projectRef,
  projectKey,
  myRole,
  myName,
  search,
  onSearchChange,
}: {
  projectRef: ProjectRef
  projectKey: string
  myRole: ProjectRole
  myName: string
  search: TaskSearch
  // Resolves once the navigation is done (the loaders of /tasks have run).
  onSearchChange: (search: TaskSearch) => Promise<void>
}) {
  const { data: options } = useSuspenseQuery(taskOptionsQuery(projectRef))
  // null: closed; otherwise open, in the column whose "+" was used (or the first one).
  const [creating, setCreating] = useState<{ statusId?: string } | null>(null)
  const [grouping, setGrouping] = useState<TaskGrouping>('none')
  const view: TaskView = search.view ?? 'list'
  const canCreate = can(myRole, 'task.create')
  const GanttView = loadedGanttView ?? LazyGanttView
  // ?new (the "C" shortcut or ⌘K, D-64) opens the form too; closing the form removes it from the URL.
  const form = canCreate ? (creating ?? (search.new ? {} : null)) : null
  // Back to the task open below the form, if any (the Sheet closes otherwise).
  const cancelForm = () => {
    setCreating(null)
    if (search.new) void onSearchChange({ ...search, new: undefined })
  }
  // The new task replaces the form in the same Sheet: the form stays until ?task is in the URL, so that the Sheet
  // does not close and reopen in between.
  const openCreated = (number: number) =>
    void onSearchChange({ ...search, new: undefined, task: number }).then(() => setCreating(null))
  const closeSheet = () => {
    setCreating(null)
    if (search.new || search.task !== undefined)
      void onSearchChange({ ...search, new: undefined, task: undefined })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <TaskFiltersBar
          options={options}
          filters={filtersOf(search)}
          onChange={(filters) =>
            onSearchChange({ ...filters, view: search.view, zoom: search.zoom })
          }
        />
        {/* The view switch is in the page header (TaskViewSwitch, 2026-11-17). */}
        <div className="flex flex-wrap items-center gap-2">
          {view === 'list' ? (
            <SelectField
              aria-label="Group by"
              value={grouping}
              onValueChange={(value) => setGrouping(value as TaskGrouping)}
              options={[
                { value: 'none', label: 'No grouping' },
                { value: 'status', label: 'Group by status' },
                { value: 'version', label: 'Group by version' },
              ]}
            />
          ) : null}
          {canCreate ? (
            <Button onClick={() => setCreating({})}>
              <Plus aria-hidden />
              New task
            </Button>
          ) : null}
        </div>
      </div>

      {view === 'kanban' ? (
        <KanbanBoard
          projectRef={projectRef}
          projectKey={projectKey}
          options={options}
          search={search}
          canMove={can(myRole, 'task.update')}
          onCreateIn={canCreate ? (statusId) => setCreating({ statusId }) : undefined}
        />
      ) : view === 'gantt' ? (
        // The fallback only shows after a slow load: the loader waits for the chunk and the data first.
        <Suspense fallback={<GanttSkeleton />}>
          <GanttView
            projectRef={projectRef}
            projectKey={projectKey}
            options={options}
            search={search}
            canEdit={can(myRole, 'task.update')}
            // The week is the default zoom: no parameter in its URL.
            onZoomChange={(zoom) =>
              onSearchChange({ ...search, zoom: zoom === defaultGanttZoom ? undefined : zoom })
            }
            onOpen={(number) => onSearchChange({ ...search, task: number })}
          />
        </Suspense>
      ) : (
        <TaskListView
          projectRef={projectRef}
          projectKey={projectKey}
          options={options}
          search={search}
          grouping={grouping}
        />
      )}

      {/* One Sheet for the creation form and the detail: the form, when open, comes first. */}
      <Sheet
        open={form !== null || search.task !== undefined}
        onOpenChange={(open) => {
          if (!open) closeSheet()
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          {form ? (
            <>
              <SheetHeader className="flex-row items-center gap-3 border-b pr-12">
                <SheetTitle className="text-sm">New task</SheetTitle>
                <SheetDescription className="sr-only">
                  Create a task in this project
                </SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-8">
                <CreateTaskForm
                  // A new "+" replaces the form, with its column selected.
                  key={form.statusId ?? 'default'}
                  projectRef={projectRef}
                  options={options}
                  defaultStatusId={form.statusId}
                  onCancel={cancelForm}
                  onCreated={openCreated}
                />
              </div>
            </>
          ) : search.task !== undefined ? (
            <TaskSheetBody
              projectRef={projectRef}
              projectKey={projectKey}
              myRole={myRole}
              myName={myName}
              number={search.task}
              options={options}
              onDeleted={() => void onSearchChange({ ...search, task: undefined })}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}

// The list reads its own query, so that the board does not load it.
function TaskListView({
  projectRef,
  projectKey,
  options,
  search,
  grouping,
}: {
  projectRef: ProjectRef
  projectKey: string
  options: TaskOptions
  search: TaskSearch
  grouping: TaskGrouping
}) {
  const { data: list } = useSuspenseQuery(taskListQuery(projectRef, filtersOf(search)))
  const filtered = Object.values(filtersOf(search)).some((v) => v !== undefined)

  return (
    <div className="flex flex-col gap-3">
      {list.tasks.length > 0 ? (
        <TaskTable
          projectRef={projectRef}
          projectKey={projectKey}
          options={options}
          tasks={list.tasks}
          search={search}
          grouping={grouping}
        />
      ) : (
        <p className="rounded-md border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          {filtered ? 'No task matches these filters.' : 'No tasks yet.'}
        </p>
      )}
      {list.hasMore ? (
        <p className="text-sm text-muted-foreground">
          Showing the {list.tasks.length} newest tasks. Use the filters to find older ones.
        </p>
      ) : null}
    </div>
  )
}

function TaskSheetBody({
  projectRef,
  projectKey,
  myRole,
  myName,
  number,
  options,
  onDeleted,
}: {
  projectRef: ProjectRef
  projectKey: string
  myRole: ProjectRole
  myName: string
  number: number
  options: TaskOptions
  onDeleted: () => void
}) {
  const { data: task, isPending, isError } = useQuery(taskQuery(projectRef, number))
  // Opening a task the list has not preloaded: the Sheet stays empty below its header for a fast load.
  const slow = useDelayedLoading(isPending)
  const key = formatTaskKey(projectKey, number)

  return (
    <>
      <SheetHeader className="flex-row items-center gap-3 border-b pr-12">
        <SheetTitle className="font-mono text-sm">{key}</SheetTitle>
        <SheetDescription className="sr-only">Task detail</SheetDescription>
        <Link
          to="/w/$workspace/p/$project/tasks/$number"
          params={{ ...projectRef, number: String(number) }}
          className="text-xs text-muted-foreground underline"
        >
          Open as a page
        </Link>
      </SheetHeader>
      <div className="px-4 pb-8">
        {slow ? (
          <LoadingRegion label="Loading the task">
            <TaskDetailSkeleton />
          </LoadingRegion>
        ) : null}
        {isError ? (
          <p className="text-sm text-muted-foreground">
            This task does not exist, or it was deleted.
          </p>
        ) : null}
        {task && !slow ? (
          <TaskDetail
            projectRef={projectRef}
            projectKey={projectKey}
            myRole={myRole}
            myName={myName}
            task={task}
            options={options}
            onDeleted={onDeleted}
          />
        ) : null}
      </div>
    </>
  )
}
