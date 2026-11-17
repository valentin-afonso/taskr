import { SelectField } from '#/components/select-field'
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
      <SelectField
        aria-label="Status"
        value={filters.status ?? ''}
        onValueChange={(value) => set('status', value)}
        options={[
          { value: '', label: 'All statuses' },
          ...options.statuses.map((s) => ({ value: s.id, label: s.name })),
        ]}
      />
      <SelectField
        aria-label="Type"
        value={filters.type ?? ''}
        onValueChange={(value) => set('type', value)}
        options={[
          { value: '', label: 'All types' },
          ...taskTypes.map((t) => ({ value: t, label: t })),
        ]}
      />
      <SelectField
        aria-label="Tag"
        value={filters.tag ?? ''}
        onValueChange={(value) => set('tag', value)}
        options={[
          { value: '', label: 'All tags' },
          ...options.tags.map((t) => ({ value: t.id, label: t.name })),
        ]}
      />
      <SelectField
        aria-label="Assignee"
        value={filters.assignee ?? ''}
        onValueChange={(value) => set('assignee', value)}
        options={[
          { value: '', label: 'Anyone' },
          { value: 'none', label: 'Unassigned' },
          ...options.people
            .filter((p) => p.canBeAssigned)
            .map((p) => ({ value: p.userId, label: p.name })),
        ]}
      />
      <SelectField
        aria-label="Version"
        value={filters.version ?? ''}
        onValueChange={(value) => set('version', value)}
        options={[
          { value: '', label: 'All versions' },
          { value: 'backlog', label: 'Backlog' },
          ...options.versions.map((v) => ({ value: v.id, label: v.name })),
        ]}
      />
      {active ? (
        <Button variant="ghost" size="sm" onClick={() => onChange({})}>
          Clear filters
        </Button>
      ) : null}
    </fieldset>
  )
}
