import { Bug, FlaskConical, type LucideIcon, Paintbrush, Plus, Wrench, Zap } from 'lucide-react'

import { ColorDot } from '#/components/color-dot'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { subtaskProgress, type TaskType, taskTypeLabels } from '#/features/tasks/task.rules'
import { cn } from '#/lib/utils'

// Types are told apart without color: a glyph each, and weight (feat and fix, the types a changelog shows, are
// bold and black; the others regular and grey). The color only reinforces it, on the glyph.
const typeStyles: Record<TaskType, { icon: LucideIcon; glyph: string; strong: boolean }> = {
  feat: { icon: Plus, glyph: 'text-blue-600', strong: true },
  fix: { icon: Bug, glyph: 'text-red-600', strong: true },
  perf: { icon: Zap, glyph: 'text-amber-600', strong: false },
  chore: { icon: Wrench, glyph: 'text-zinc-500', strong: false },
  style: { icon: Paintbrush, glyph: 'text-pink-600', strong: false },
  test: { icon: FlaskConical, glyph: 'text-teal-600', strong: false },
}

// The glyph of each type alone, for monochrome uses (radar of the profile, D-71).
export const taskTypeIcons: Record<TaskType, LucideIcon> = {
  feat: typeStyles.feat.icon,
  fix: typeStyles.fix.icon,
  perf: typeStyles.perf.icon,
  chore: typeStyles.chore.icon,
  style: typeStyles.style.icon,
  test: typeStyles.test.icon,
}

// Conventional Commits type (D-13), shown as written in a commit message: a square code token, where tags are pills.
export function TaskTypeBadge({ type }: { type: TaskType }) {
  const { icon: Icon, glyph, strong } = typeStyles[type]
  return (
    <span
      title={taskTypeLabels[type]}
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border bg-background py-px pr-1.5 pl-1 font-mono text-xs leading-4',
        strong ? 'font-semibold text-foreground' : 'text-muted-foreground',
      )}
    >
      <Icon aria-hidden strokeWidth={strong ? 2.5 : 2} className={cn('size-3 shrink-0', glyph)} />
      {type}
    </span>
  )
}

export function TagChip({ tag }: { tag: TaskOptions['tags'][number] }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-px text-xs leading-4">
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
        className="h-1 w-12 overflow-hidden bg-muted"
      >
        <span className="block h-full bg-foreground" style={{ width: `${percent}%` }} />
      </span>
      {done}/{total}
    </span>
  )
}
