import { ColorDot } from '#/components/color-dot'
import { NativeSelect } from '#/components/native-select'
import { Input } from '#/components/ui/input'
import type { TaskDetail, TaskOptions } from '#/features/tasks/task.functions'
import { type TaskChanges, taskTypeLabels, taskTypes } from '#/features/tasks/task.rules'
import { cn } from '#/lib/utils'

function Property({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-xs text-muted-foreground">
          {label}
        </label>
      ) : (
        <span className="text-xs text-muted-foreground">{label}</span>
      )}
      {children}
    </div>
  )
}

// Fields of a task, each saved as soon as it changes. Disabled when the task is locked (D-45).
export function TaskProperties({
  task,
  options,
  disabled,
  onChange,
}: {
  task: TaskDetail
  options: TaskOptions
  disabled: boolean
  onChange: (changes: TaskChanges) => void
}) {
  const id = (name: string) => `task-${task.id}-${name}`
  // Released versions are not offered (D-14), except the task's own version when it is locked.
  const versions = options.versions.filter((v) => v.status === 'planned' || v.id === task.versionId)
  const assignable = options.people.filter((p) => p.canBeAssigned || p.userId === task.assigneeId)
  const tagSet = new Set(task.tagIds)

  return (
    <div className="flex flex-col gap-4">
      <Property label="Status" htmlFor={id('status')}>
        <NativeSelect
          id={id('status')}
          value={task.statusId}
          disabled={disabled}
          onChange={(e) => onChange({ statusId: e.target.value })}
        >
          {options.statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </Property>
      <Property label="Type" htmlFor={id('type')}>
        <NativeSelect
          id={id('type')}
          value={task.type}
          disabled={disabled}
          onChange={(e) => onChange({ type: e.target.value as TaskDetail['type'] })}
        >
          {taskTypes.map((t) => (
            <option key={t} value={t}>
              {t} · {taskTypeLabels[t]}
            </option>
          ))}
        </NativeSelect>
      </Property>
      <Property label="Assignee" htmlFor={id('assignee')}>
        <NativeSelect
          id={id('assignee')}
          value={task.assigneeId ?? ''}
          disabled={disabled}
          onChange={(e) => onChange({ assigneeId: e.target.value || null })}
        >
          <option value="">Unassigned</option>
          {assignable.map((p) => (
            <option key={p.userId} value={p.userId}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Property>
      <Property label="Version" htmlFor={id('version')}>
        <NativeSelect
          id={id('version')}
          value={task.versionId ?? ''}
          disabled={disabled}
          onChange={(e) => onChange({ versionId: e.target.value || null })}
        >
          <option value="">Backlog (no version)</option>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
              {v.status === 'released' ? ' (released)' : ''}
            </option>
          ))}
        </NativeSelect>
      </Property>
      <div className="grid grid-cols-2 gap-2">
        <Property label="Start" htmlFor={id('start')}>
          <Input
            id={id('start')}
            type="date"
            value={task.startDate ?? ''}
            // P-28 → D-60: not after the due date (the server refuses it too).
            max={task.dueDate ?? undefined}
            disabled={disabled}
            onChange={(e) => onChange({ startDate: e.target.value || null })}
          />
        </Property>
        <Property label="Due" htmlFor={id('due')}>
          <Input
            id={id('due')}
            type="date"
            value={task.dueDate ?? ''}
            min={task.startDate ?? undefined}
            disabled={disabled}
            onChange={(e) => onChange({ dueDate: e.target.value || null })}
          />
        </Property>
      </div>
      <Property label="Tags">
        {options.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {options.tags.map((t) => {
              const on = tagSet.has(t.id)
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      tagIds: on ? task.tagIds.filter((x) => x !== t.id) : [...task.tagIds, t.id],
                    })
                  }
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs disabled:opacity-50',
                    on
                      ? 'border-foreground bg-muted font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <ColorDot color={t.color} className="size-2" />
                  {t.name}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No tags in this project.</p>
        )}
      </Property>
    </div>
  )
}
