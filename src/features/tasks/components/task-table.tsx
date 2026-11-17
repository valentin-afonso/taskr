import { Link } from '@tanstack/react-router'
import {
  createColumnHelper,
  createSortedRowModel,
  type Row,
  rowSortingFeature,
  type SortingState,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, Lock } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { FormError } from '#/components/form-error'
import { SelectField } from '#/components/select-field'
import { UserHoverCard } from '#/components/user-hover-card'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { SubtaskProgress, TagChip, TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { type TaskOptions, type TaskRow, updateTask } from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { formatTaskKey, lockedTaskMessage } from '#/features/tasks/task.rules'
import type { TaskSearch } from '#/features/tasks/task.schemas'
import { useQueryAction } from '#/lib/use-query-action'
import { cn } from '#/lib/utils'

export type TaskGrouping = 'none' | 'status' | 'version'

// The sub-tasks get their own column only in a table at least 72rem wide (container query); in a narrower one, the
// progress follows the tags in the title cell.
const columnClasses: Record<string, string> = { subtasks: 'hidden @6xl:table-cell' }

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})
const helper = createColumnHelper<typeof features, TaskRow>()

// Compares rows by the index of their value in an ordered list (columns of the board, versions by semver).
function byIndex(order: Map<string | null, number>) {
  return (a: Row<typeof features, TaskRow>, b: Row<typeof features, TaskRow>, columnId: string) =>
    (order.get(a.getValue<string | null>(columnId)) ?? Number.MAX_SAFE_INTEGER) -
    (order.get(b.getValue<string | null>(columnId)) ?? Number.MAX_SAFE_INTEGER)
}

// List view (F-16, P-03 → D-52): TanStack Table sorts; grouping by status or version is done on the sorted rows so
// that groups follow the order of the board columns and of the versions. The status is editable inline; the assignee
// is shown as an avatar with a hover card. One line per task (2026-11-17): the tags follow the title, the sub-tasks
// have their own column.
export function TaskTable({
  projectRef,
  projectKey,
  options,
  tasks,
  search,
  grouping,
}: {
  projectRef: ProjectRef
  projectKey: string
  options: TaskOptions
  tasks: TaskRow[]
  search: TaskSearch
  grouping: TaskGrouping
}) {
  const { run, pending, error } = useQueryAction()
  const [sorting, setSorting] = useState<SortingState>([{ id: 'number', desc: true }])

  const lookups = useMemo(() => {
    const statusOrder = new Map<string | null, number>(options.statuses.map((s, i) => [s.id, i]))
    // Versions come highest first; the backlog (null) goes after them.
    const versionOrder = new Map<string | null, number>(options.versions.map((v, i) => [v.id, i]))
    versionOrder.set(null, options.versions.length)
    return {
      statusOrder,
      versionOrder,
      status: new Map(options.statuses.map((s) => [s.id, s])),
      version: new Map(options.versions.map((v) => [v.id, v])),
      tag: new Map(options.tags.map((t) => [t.id, t])),
      person: new Map(options.people.map((p) => [p.userId, p])),
    }
  }, [options])

  const columns = useMemo(() => {
    const isLocked = (task: TaskRow) =>
      task.versionId !== null && lookups.version.get(task.versionId)?.status === 'released'
    const anyLocked = tasks.some(isLocked)
    const change = (task: TaskRow, changes: { statusId?: string }) =>
      run(
        () => updateTask({ data: { ...projectRef, taskId: task.id, changes } }),
        [taskKeys.all(projectRef)],
      )

    return helper.columns([
      helper.accessor('number', {
        header: 'Key',
        // A locked task is spotted from the left edge: a lock before its key (2026-11-17).
        cell: (info) => (
          <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
            {isLocked(info.row.original) ? (
              <Lock
                aria-label="Locked: its version is released"
                className="size-3.5 text-foreground"
              />
            ) : anyLocked ? (
              // Keeps the keys aligned when some rows have a lock.
              <span aria-hidden className="size-3.5" />
            ) : null}
            {formatTaskKey(projectKey, info.getValue())}
          </span>
        ),
      }),
      helper.accessor('title', {
        header: 'Title',
        sortFn: 'alphanumeric',
        cell: (info) => {
          const task = info.row.original
          return (
            <div className="flex min-w-64 flex-wrap items-center gap-x-3 gap-y-1.5">
              <Link
                to="/w/$workspace/p/$project/tasks"
                params={projectRef}
                search={{ ...search, task: task.number }}
                className="font-medium hover:underline"
              >
                {task.title}
              </Link>
              {task.tagIds.map((id) => {
                const tag = lookups.tag.get(id)
                return tag ? <TagChip key={id} tag={tag} /> : null
              })}
              {/* In a narrow table, the progress stays here instead of its own column. */}
              {task.subtaskCount > 0 ? (
                <span className="@6xl:hidden">
                  <SubtaskProgress done={task.subtaskDone} total={task.subtaskCount} />
                </span>
              ) : null}
            </div>
          )
        },
      }),
      helper.accessor('type', {
        header: 'Type',
        cell: (info) => <TaskTypeBadge type={info.getValue()} />,
      }),
      helper.accessor('statusId', {
        id: 'status',
        header: 'Status',
        sortFn: byIndex(lookups.statusOrder),
        cell: (info) => {
          const task = info.row.original
          const status = lookups.status.get(task.statusId)
          // A locked task shows its status as plain text, instead of a greyed-out select (2026-11-17).
          if (isLocked(task)) {
            return (
              <span
                title={lockedTaskMessage}
                className="flex h-8 items-center gap-2 text-muted-foreground"
              >
                <ColorDot color={status?.color ?? 'gray'} />
                {status?.name ?? 'Unknown column'}
              </span>
            )
          }
          return (
            <span className="flex items-center gap-2">
              <ColorDot color={status?.color ?? 'gray'} />
              <SelectField
                aria-label={`Status of ${formatTaskKey(projectKey, task.number)}`}
                value={task.statusId}
                disabled={pending}
                onValueChange={(value) => change(task, { statusId: value })}
                size="sm"
                options={options.statuses.map((s) => ({ value: s.id, label: s.name }))}
              />
            </span>
          )
        },
      }),
      // Share of the sub-tasks done; the tasks without any come last.
      helper.accessor(
        (task) => (task.subtaskCount > 0 ? task.subtaskDone / task.subtaskCount : undefined),
        {
          id: 'subtasks',
          header: 'Sub-tasks',
          sortUndefined: 'last',
          cell: (info) => {
            const task = info.row.original
            return task.subtaskCount > 0 ? (
              <SubtaskProgress done={task.subtaskDone} total={task.subtaskCount} />
            ) : (
              <None label="No sub-tasks" />
            )
          },
        },
      ),
      helper.accessor('assigneeId', {
        id: 'assignee',
        header: 'Assignee',
        sortUndefined: 'last',
        sortFn: (a, b) =>
          (lookups.person.get(a.original.assigneeId ?? '')?.name ?? '￿').localeCompare(
            lookups.person.get(b.original.assigneeId ?? '')?.name ?? '￿',
          ),
        // Read only (2026-11-17): the avatar and a hover card; the assignee is changed in the task detail.
        cell: (info) => {
          const person = lookups.person.get(info.getValue() ?? '')
          return person ? (
            <UserHoverCard name={person.name} email={person.email} />
          ) : (
            <None label="Unassigned" />
          )
        },
      }),
      helper.accessor('versionId', {
        id: 'version',
        header: 'Version',
        sortFn: byIndex(lookups.versionOrder),
        cell: (info) => {
          const id = info.getValue()
          if (!id) return <span className="text-xs text-muted-foreground">Backlog</span>
          const version = lookups.version.get(id)
          return version?.status === 'released' ? (
            <ReleasedVersionChip name={version.name} />
          ) : (
            <span className="font-mono text-xs">{version?.name ?? '?'}</span>
          )
        },
      }),
      helper.accessor('dueDate', {
        header: 'Due',
        sortUndefined: 'last',
        cell: (info) => {
          const due = info.getValue()
          return due ? <span className="text-xs">{due}</span> : <None label="No due date" />
        },
      }),
    ])
  }, [lookups, options.statuses, pending, projectKey, projectRef, run, search, tasks])

  const table = useTable({
    features,
    columns,
    data: tasks,
    state: { sorting },
    onSortingChange: setSorting,
  })

  const rows = table.getRowModel().rows
  const groups = useMemo(() => {
    if (grouping === 'none')
      return [{ key: 'all', label: null, color: null, released: false, rows }]
    const field = grouping === 'status' ? 'statusId' : 'versionId'
    const order = grouping === 'status' ? lookups.statusOrder : lookups.versionOrder
    const buckets = new Map<string | null, typeof rows>()
    for (const row of rows) {
      const value = row.original[field]
      buckets.set(value, [...(buckets.get(value) ?? []), row])
    }
    return [...buckets.entries()]
      .sort(([a], [b]) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity))
      .map(([value, groupRows]) => ({
        key: value ?? 'none',
        label:
          grouping === 'status'
            ? (lookups.status.get(value ?? '')?.name ?? 'Unknown column')
            : value
              ? (lookups.version.get(value)?.name ?? 'Unknown version')
              : 'Backlog',
        color: grouping === 'status' ? (lookups.status.get(value ?? '')?.color ?? null) : null,
        released: grouping === 'version' && lookups.version.get(value ?? '')?.status === 'released',
        rows: groupRows,
      }))
  }, [grouping, lookups, rows])

  const columnCount = table.getAllLeafColumns().length

  return (
    <div className="flex flex-col gap-2">
      <FormError message={error} />
      {/* `relative`: the sr-only texts of the cells (absolute) stay in the scroller instead of widening the page. */}
      <div className="@container relative overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  const Icon =
                    sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                      }
                      className={cn(
                        'px-4 py-2.5 font-medium whitespace-nowrap',
                        columnClasses[header.column.id],
                      )}
                    >
                      {header.isPlaceholder ? null : (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            'inline-flex items-center gap-1 hover:text-foreground',
                            sorted && 'text-foreground',
                          )}
                        >
                          <table.FlexRender header={header} />
                          <Icon
                            aria-hidden
                            className={cn(
                              'size-3',
                              sorted ? 'text-foreground' : 'text-muted-foreground/50',
                            )}
                          />
                        </button>
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.key}>
                {group.label !== null ? (
                  <tr className="border-t bg-sunken">
                    <th colSpan={columnCount} scope="rowgroup" className="px-4 py-2.5 text-left">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        {group.color ? <ColorDot color={group.color} /> : null}
                        {group.label}
                        <span className="text-xs font-normal text-muted-foreground">
                          {group.rows.length}
                        </span>
                        {group.released ? (
                          <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                            <Lock aria-hidden className="size-3 text-foreground" />
                            Released, its tasks are locked
                          </span>
                        ) : null}
                      </span>
                    </th>
                  </tr>
                ) : null}
                {group.rows.map((row) => (
                  <tr key={row.id} className="border-t transition-colors hover:bg-sunken">
                    {row.getAllCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn(
                          'px-4 py-3',
                          // The title takes the room left; the other columns fit their content.
                          cell.column.id === 'title' ? 'w-full' : 'whitespace-nowrap',
                          columnClasses[cell.column.id],
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// A released version, filled black like its badge on the versions page: the task is locked (D-45).
function ReleasedVersionChip({ name }: { name: string }) {
  return (
    <span
      title={lockedTaskMessage}
      className="inline-flex items-center gap-1 rounded-sm bg-foreground py-px pr-1.5 pl-1 font-mono text-xs leading-4 text-background"
    >
      <Lock aria-hidden className="size-3" />
      {name}
      <span className="sr-only">, released</span>
    </span>
  )
}

// An empty cell: a dash, with its meaning for screen readers.
function None({ label }: { label: string }) {
  return (
    <span className="text-xs text-muted-foreground">
      <span aria-hidden>—</span>
      <span className="sr-only">{label}</span>
    </span>
  )
}
