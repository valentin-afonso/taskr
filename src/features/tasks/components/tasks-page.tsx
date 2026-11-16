import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChartGantt, Columns3, List, Plus } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'

import { NativeSelect } from '#/components/native-select'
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
import { type TaskGrouping, TaskTable } from '#/features/tasks/components/task-table'
import { defaultGanttZoom } from '#/features/tasks/gantt.rules'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { taskListQuery, taskOptionsQuery, taskQuery } from '#/features/tasks/task.queries'
import { formatTaskKey } from '#/features/tasks/task.rules'
import { filtersOf, type TaskSearch, type TaskView, taskViews } from '#/features/tasks/task.schemas'

const viewLabels: Record<TaskView, string> = { list: 'List', kanban: 'Board', gantt: 'Gantt' }
const viewIcons: Record<TaskView, typeof List> = { list: List, kanban: Columns3, gantt: ChartGantt }

// Loaded on demand (P-24): the list and the board do not download the Gantt.
const GanttView = lazy(() =>
  import('#/features/tasks/components/gantt/gantt-view').then((m) => ({ default: m.GanttView })),
)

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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TaskFiltersBar
          options={options}
          filters={filtersOf(search)}
          onChange={(filters) =>
            onSearchChange({ ...filters, view: search.view, zoom: search.zoom })
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          <fieldset className="flex rounded-md border bg-sunken p-0.5">
            <legend className="sr-only">View</legend>
            {taskViews.map((v) => {
              const Icon = viewIcons[v]
              return (
                <Button
                  key={v}
                  size="sm"
                  variant="ghost"
                  aria-pressed={view === v}
                  className="h-7 rounded-sm text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:outline aria-pressed:outline-1 aria-pressed:outline-border"
                  // The list is the default view: no parameter in its URL.
                  onClick={() =>
                    onSearchChange({
                      ...search,
                      view: v === 'list' ? undefined : v,
                      zoom: v === 'gantt' ? search.zoom : undefined,
                    })
                  }
                >
                  <Icon aria-hidden />
                  {viewLabels[v]}
                </Button>
              )
            })}
          </fieldset>
          {view === 'list' ? (
            <NativeSelect
              aria-label="Group by"
              value={grouping}
              onChange={(e) => setGrouping(e.target.value as TaskGrouping)}
            >
              <option value="none">No grouping</option>
              <option value="status">Group by status</option>
              <option value="version">Group by version</option>
            </NativeSelect>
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
        <Suspense
          fallback={<p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>}
        >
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
    <>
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
    </>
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
        {isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
        {isError ? (
          <p className="text-sm text-muted-foreground">
            This task does not exist, or it was deleted.
          </p>
        ) : null}
        {task ? (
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
