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
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'

import { ColorDot } from '#/components/color-dot'
import { FormError } from '#/components/form-error'
import { NativeSelect } from '#/components/native-select'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { SubtaskProgress, TagChip, TaskTypeBadge } from '#/features/tasks/components/task-badges'
import { type TaskOptions, type TaskRow, updateTask } from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { formatTaskKey } from '#/features/tasks/task.rules'
import type { TaskSearch } from '#/features/tasks/task.schemas'
import { useQueryAction } from '#/lib/use-query-action'
import { cn } from '#/lib/utils'

export type TaskGrouping = 'none' | 'status' | 'version'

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
// that groups follow the order of the board columns and of the versions. Status and assignee are editable inline.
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
      person: new Map(options.people.map((p) => [p.userId, p.name])),
    }
  }, [options])

  const assignable = useMemo(() => options.people.filter((p) => p.canBeAssigned), [options])

  const columns = useMemo(() => {
    const isLocked = (task: TaskRow) =>
      task.versionId !== null && lookups.version.get(task.versionId)?.status === 'released'
    const change = (task: TaskRow, changes: { statusId?: string; assigneeId?: string | null }) =>
      run(
        () => updateTask({ data: { ...projectRef, taskId: task.id, changes } }),
        [taskKeys.all(projectRef)],
      )

    return helper.columns([
      helper.accessor('number', {
        header: 'Key',
        cell: (info) => (
          <span className="font-mono text-xs text-muted-foreground">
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
            <div className="flex min-w-48 flex-col gap-1">
              <Link
                to="/w/$workspace/p/$project/tasks"
                params={projectRef}
                search={{ ...search, task: task.number }}
                className="font-medium hover:underline"
              >
                {task.title}
              </Link>
              {task.tagIds.length > 0 || task.subtaskCount > 0 ? (
                <div className="flex flex-wrap items-center gap-1">
                  {task.tagIds.map((id) => {
                    const tag = lookups.tag.get(id)
                    return tag ? <TagChip key={id} tag={tag} /> : null
                  })}
                  <SubtaskProgress done={task.subtaskDone} total={task.subtaskCount} />
                </div>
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
          return (
            <span className="flex items-center gap-2">
              <ColorDot color={lookups.status.get(task.statusId)?.color ?? 'gray'} />
              <NativeSelect
                aria-label={`Status of ${formatTaskKey(projectKey, task.number)}`}
                value={task.statusId}
                disabled={pending || isLocked(task)}
                onChange={(e) => change(task, { statusId: e.target.value })}
                className="h-8"
              >
                {options.statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </span>
          )
        },
      }),
      helper.accessor('assigneeId', {
        id: 'assignee',
        header: 'Assignee',
        sortUndefined: 'last',
        sortFn: (a, b) =>
          (lookups.person.get(a.original.assigneeId ?? '') ?? '￿').localeCompare(
            lookups.person.get(b.original.assigneeId ?? '') ?? '￿',
          ),
        cell: (info) => {
          const task = info.row.original
          return (
            <NativeSelect
              aria-label={`Assignee of ${formatTaskKey(projectKey, task.number)}`}
              value={task.assigneeId ?? ''}
              disabled={pending || isLocked(task)}
              onChange={(e) => change(task, { assigneeId: e.target.value || null })}
              className="h-8 max-w-40"
            >
              <option value="">Unassigned</option>
              {assignable.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          )
        },
      }),
      helper.accessor('versionId', {
        id: 'version',
        header: 'Version',
        sortFn: byIndex(lookups.versionOrder),
        cell: (info) => {
          const id = info.getValue()
          return id ? (
            <span className="font-mono text-xs">{lookups.version.get(id)?.name ?? '?'}</span>
          ) : (
            <span className="text-xs text-muted-foreground">Backlog</span>
          )
        },
      }),
      helper.accessor('dueDate', {
        header: 'Due',
        sortUndefined: 'last',
        cell: (info) => <span className="text-xs whitespace-nowrap">{info.getValue() ?? '—'}</span>,
      }),
    ])
  }, [assignable, lookups, options.statuses, pending, projectKey, projectRef, run, search])

  const table = useTable({
    features,
    columns,
    data: tasks,
    state: { sorting },
    onSortingChange: setSorting,
  })

  const rows = table.getRowModel().rows
  const groups = useMemo(() => {
    if (grouping === 'none') return [{ key: 'all', label: null, color: null, rows }]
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
        rows: groupRows,
      }))
  }, [grouping, lookups, rows])

  const columnCount = table.getAllLeafColumns().length

  return (
    <div className="flex flex-col gap-2">
      <FormError message={error} />
      <div className="overflow-x-auto rounded-lg border">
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
                      className="px-3 py-2 font-medium whitespace-nowrap"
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
                    <th colSpan={columnCount} scope="rowgroup" className="px-3 py-2 text-left">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        {group.color ? <ColorDot color={group.color} /> : null}
                        {group.label}
                        <span className="text-xs font-normal text-muted-foreground">
                          {group.rows.length}
                        </span>
                      </span>
                    </th>
                  </tr>
                ) : null}
                {group.rows.map((row) => (
                  <tr key={row.id} className="border-t align-top transition-colors hover:bg-sunken">
                    {row.getAllCells().map((cell) => (
                      <td key={cell.id} className="px-3 py-2">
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
