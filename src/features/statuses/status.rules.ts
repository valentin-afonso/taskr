// Kanban column rules (D-05, D-43): pure functions, shared by the client and the server.
import type { ColorName } from '#/lib/colors'

export const statusCategories = ['todo', 'in_progress', 'done'] as const
export type StatusCategory = (typeof statusCategories)[number]

export const categoryLabels: Record<StatusCategory, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
}

// Columns created with every project, in this order (D-05, BR-102).
export const defaultStatuses: { name: string; color: ColorName; category: StatusCategory }[] = [
  { name: 'Backlog', color: 'gray', category: 'todo' },
  { name: 'Todo', color: 'blue', category: 'todo' },
  { name: 'In progress', color: 'amber', category: 'in_progress' },
  { name: 'Review', color: 'violet', category: 'in_progress' },
  { name: 'Done', color: 'green', category: 'done' },
]

type StatusLike = { id: string; category: StatusCategory }

// Where the tasks of a column can go when it is deleted (D-43): another column of the same category. Moving them
// across categories would complete or reopen them in bulk (completed_at, credit of the assignee in the grids, D-08)
// as a side effect of a settings change, so it is refused (phase 3 choice, P-32, not validated).
export function transferTargets<T extends StatusLike>(statuses: T[], sourceId: string): T[] {
  const source = statuses.find((s) => s.id === sourceId)
  if (!source) return []
  return statuses.filter((s) => s.id !== sourceId && s.category === source.category)
}

// Neighbors of a column after moving it one step up or down: the server places it between them (P-04).
export function neighborsAfterStep<T extends { id: string }>(
  statuses: T[],
  id: string,
  direction: 'up' | 'down',
): { previousId: string | null; nextId: string | null } | null {
  const index = statuses.findIndex((s) => s.id === id)
  if (index === -1) return null
  const target = direction === 'up' ? index - 1 : index + 1
  if (target < 0 || target >= statuses.length) return null
  // In the list without the moved column, it lands at index `target`: between others[target - 1] and others[target].
  const others = statuses.filter((s) => s.id !== id)
  return {
    previousId: others[target - 1]?.id ?? null,
    nextId: others[target]?.id ?? null,
  }
}
