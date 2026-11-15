import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'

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
import { TaskDetail } from '#/features/tasks/components/task-detail'
import { TaskFiltersBar } from '#/features/tasks/components/task-filters'
import { type TaskGrouping, TaskTable } from '#/features/tasks/components/task-table'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { taskListQuery, taskOptionsQuery, taskQuery } from '#/features/tasks/task.queries'
import { formatTaskKey } from '#/features/tasks/task.rules'
import { filtersOf, type TaskSearch } from '#/features/tasks/task.schemas'

// Tasks of the project (J-05): list view with filters in the URL (P-06 → D-52), creation, and the detail in a
// Sheet (?task=42, D-47). Kanban and Gantt views come in phases 5 and 8.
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
  onSearchChange: (search: TaskSearch) => void
}) {
  const { data: options } = useSuspenseQuery(taskOptionsQuery(projectRef))
  const { data: list } = useSuspenseQuery(taskListQuery(projectRef, filtersOf(search)))
  const [creating, setCreating] = useState(false)
  const [grouping, setGrouping] = useState<TaskGrouping>('none')
  const filtered = Object.values(filtersOf(search)).some((v) => v !== undefined)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TaskFiltersBar
          options={options}
          filters={filtersOf(search)}
          onChange={(filters) => onSearchChange({ ...filters, view: search.view })}
        />
        <div className="flex items-center gap-2">
          <NativeSelect
            aria-label="Group by"
            value={grouping}
            onChange={(e) => setGrouping(e.target.value as TaskGrouping)}
          >
            <option value="none">No grouping</option>
            <option value="status">Group by status</option>
            <option value="version">Group by version</option>
          </NativeSelect>
          {can(myRole, 'task.create') && !creating ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden />
              New task
            </Button>
          ) : null}
        </div>
      </div>

      {creating ? (
        <CreateTaskForm
          projectRef={projectRef}
          options={options}
          onCancel={() => setCreating(false)}
          onCreated={(number) => {
            setCreating(false)
            onSearchChange({ ...search, task: number })
          }}
        />
      ) : null}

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

      <Sheet
        open={search.task !== undefined}
        onOpenChange={(open) => {
          if (!open) onSearchChange({ ...search, task: undefined })
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          {search.task !== undefined ? (
            <TaskSheetBody
              projectRef={projectRef}
              projectKey={projectKey}
              myRole={myRole}
              myName={myName}
              number={search.task}
              options={options}
              onDeleted={() => onSearchChange({ ...search, task: undefined })}
            />
          ) : null}
        </SheetContent>
      </Sheet>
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
