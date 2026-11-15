import { ColorDot } from '#/components/color-dot'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { subtaskProgress, type TaskType, taskTypeLabels } from '#/features/tasks/task.rules'
import { cn } from '#/lib/utils'

const typeClasses: Record<TaskType, string> = {
  feat: 'border-blue-300 text-blue-700 dark:border-blue-800 dark:text-blue-300',
  fix: 'border-red-300 text-red-700 dark:border-red-800 dark:text-red-300',
  perf: 'border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-300',
  chore: 'border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300',
  style: 'border-pink-300 text-pink-700 dark:border-pink-800 dark:text-pink-300',
  test: 'border-teal-300 text-teal-700 dark:border-teal-800 dark:text-teal-300',
}

// Conventional Commits type (D-13), shown as written in a commit message.
export function TaskTypeBadge({ type }: { type: TaskType }) {
  return (
    <span
      title={taskTypeLabels[type]}
      className={cn('rounded border px-1.5 py-px font-mono text-xs', typeClasses[type])}
    >
      {type}
    </span>
  )
}

export function TagChip({ tag }: { tag: TaskOptions['tags'][number] }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-px text-xs">
      <ColorDot color={tag.color} className="size-2" />
      {tag.name}
    </span>
  )
}

export function SubtaskProgress({ done, total }: { done: number; total: number }) {
  if (total === 0) return null
  const percent = subtaskProgress(done, total)
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Sub-tasks done"
        className="h-1.5 w-12 overflow-hidden rounded-full bg-muted"
      >
        <span className="block h-full bg-green-500" style={{ width: `${percent}%` }} />
      </span>
      {done}/{total}
    </span>
  )
}
