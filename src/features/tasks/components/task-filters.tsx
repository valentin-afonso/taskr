import { NativeSelect } from '#/components/native-select'
import { Button } from '#/components/ui/button'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { taskTypes } from '#/features/tasks/task.rules'
import type { TaskFilters } from '#/features/tasks/task.schemas'

// Filters shared by the task views, stored in the URL by the route (P-06 → D-52).
export function TaskFiltersBar({
  options,
  filters,
  onChange,
}: {
  options: TaskOptions
  filters: TaskFilters
  onChange: (filters: TaskFilters) => void
}) {
  const set = (key: keyof TaskFilters, value: string) =>
    onChange({ ...filters, [key]: value === '' ? undefined : value })
  const active = Object.values(filters).some((v) => v !== undefined)

  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">Filters</legend>
      <NativeSelect
        aria-label="Status"
        value={filters.status ?? ''}
        onChange={(e) => set('status', e.target.value)}
      >
        <option value="">All statuses</option>
        {options.statuses.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Type"
        value={filters.type ?? ''}
        onChange={(e) => set('type', e.target.value)}
      >
        <option value="">All types</option>
        {taskTypes.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Tag"
        value={filters.tag ?? ''}
        onChange={(e) => set('tag', e.target.value)}
      >
        <option value="">All tags</option>
        {options.tags.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Assignee"
        value={filters.assignee ?? ''}
        onChange={(e) => set('assignee', e.target.value)}
      >
        <option value="">Anyone</option>
        <option value="none">Unassigned</option>
        {options.people
          .filter((p) => p.canBeAssigned)
          .map((p) => (
            <option key={p.userId} value={p.userId}>
              {p.name}
            </option>
          ))}
      </NativeSelect>
      <NativeSelect
        aria-label="Version"
        value={filters.version ?? ''}
        onChange={(e) => set('version', e.target.value)}
      >
        <option value="">All versions</option>
        <option value="backlog">Backlog</option>
        {options.versions.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </NativeSelect>
      {active ? (
        <Button variant="ghost" size="sm" onClick={() => onChange({})}>
          Clear filters
        </Button>
      ) : null}
    </fieldset>
  )
}
