// Board rules (P-04 → D-54): pure functions shared by the board (drag and drop, card menu, optimistic update) and
// the server (column limits). A column is identified by its status id, a card by its task id.

// Cards shown per column, then "Load more" adds as many, up to the maximum.
export const boardColumnLimit = 100
export const boardColumnMaxLimit = 2000

// Cards to show per column, for the columns where "Load more" was used.
export type BoardLimits = Record<string, number>

// Task ids of each column, in board order.
export type ColumnItems = Record<string, string[]>

// What the server needs to place a task (moveTask): its column, and its neighbors there (null = start / end of the
// column; both null = the end of the column, after the cards that are not loaded too).
export type TaskMove = {
  taskId: string
  statusId: string
  previousId: string | null
  nextId: string | null
}

export type BoardColumn<T> = { statusId: string; total: number; hasMore: boolean; tasks: T[] }

// Ids of the board, one entry per column of the project, empty columns included.
export function columnItems<T extends { id: string }>(
  statusIds: string[],
  columns: BoardColumn<T>[],
): ColumnItems {
  const byStatus = new Map(columns.map((c) => [c.statusId, c.tasks.map((t) => t.id)]))
  return Object.fromEntries(statusIds.map((id) => [id, byStatus.get(id) ?? []]))
}

// Column of an id: the column itself for a column id, the column holding the card for a task id.
export function columnOf(items: ColumnItems, id: string): string | null {
  if (id in items) return id
  for (const [statusId, ids] of Object.entries(items)) {
    if (ids.includes(id)) return statusId
  }
  return null
}

// While dragging, the card enters another column at `index` (clamped to the column).
export function moveToColumn(
  items: ColumnItems,
  taskId: string,
  statusId: string,
  index: number,
): ColumnItems {
  const from = columnOf(items, taskId)
  if (from === null || from === taskId || from === statusId || !(statusId in items)) return items
  const target = items[statusId]
  const at = Math.max(0, Math.min(index, target.length))
  return {
    ...items,
    [from]: items[from].filter((id) => id !== taskId),
    [statusId]: [...target.slice(0, at), taskId, ...target.slice(at)],
  }
}

// Within its column, the card takes the place of another card.
export function reorderInColumn(items: ColumnItems, taskId: string, overId: string): ColumnItems {
  const statusId = columnOf(items, taskId)
  if (statusId === null || statusId === taskId || columnOf(items, overId) !== statusId) return items
  const ids = items[statusId]
  const from = ids.indexOf(taskId)
  const to = ids.indexOf(overId)
  if (from === -1 || to === -1 || from === to) return items
  const next = [...ids]
  next.splice(from, 1)
  next.splice(to, 0, taskId)
  return { ...items, [statusId]: next }
}

// The place of a card on the board, as moveTask expects it.
export function placeOf(items: ColumnItems, taskId: string): TaskMove | null {
  const statusId = columnOf(items, taskId)
  if (statusId === null || statusId === taskId) return null
  const ids = items[statusId]
  const index = ids.indexOf(taskId)
  return {
    taskId,
    statusId,
    previousId: ids[index - 1] ?? null,
    nextId: ids[index + 1] ?? null,
  }
}

// Whether a drag ended where the card was: nothing to send.
export function isSamePlace(before: ColumnItems, move: TaskMove): boolean {
  const place = placeOf(before, move.taskId)
  return (
    place !== null &&
    place.statusId === move.statusId &&
    place.previousId === move.previousId &&
    place.nextId === move.nextId
  )
}

// Card menu, the alternative to dragging (O-21 → D-54): one step up or down in the column.
export function stepMove(
  items: ColumnItems,
  taskId: string,
  direction: 'up' | 'down',
): TaskMove | null {
  const statusId = columnOf(items, taskId)
  if (statusId === null || statusId === taskId) return null
  const ids = items[statusId]
  const index = ids.indexOf(taskId)
  const target = direction === 'up' ? index - 1 : index + 1
  if (target < 0 || target >= ids.length) return null
  // Without the moved card, it lands at index `target`: between others[target - 1] and others[target].
  const others = ids.filter((id) => id !== taskId)
  return {
    taskId,
    statusId,
    previousId: others[target - 1] ?? null,
    nextId: others[target] ?? null,
  }
}

// Card menu: to the end of another column.
export function moveToEnd(taskId: string, statusId: string): TaskMove {
  return { taskId, statusId, previousId: null, nextId: null }
}

// Optimistic update of the board: the card leaves its column and lands after `previousId`, or before `nextId`, or
// at the end of the column when neither is there. The server answer replaces it right after.
export function applyMove<T extends { id: string; statusId: string }>(
  columns: BoardColumn<T>[],
  move: TaskMove,
): BoardColumn<T>[] {
  const source = columns.find((c) => c.tasks.some((t) => t.id === move.taskId))
  const moved = source?.tasks.find((t) => t.id === move.taskId)
  if (!source || !moved) return columns
  const changesColumn = source.statusId !== move.statusId

  const withoutTask = columns.map((c) =>
    c === source
      ? {
          ...c,
          tasks: c.tasks.filter((t) => t.id !== move.taskId),
          total: changesColumn ? c.total - 1 : c.total,
        }
      : c,
  )
  const target = withoutTask.find((c) => c.statusId === move.statusId) ?? {
    statusId: move.statusId,
    total: 0,
    hasMore: false,
    tasks: [],
  }
  const tasks = [...target.tasks]
  const afterPrevious = tasks.findIndex((t) => t.id === move.previousId)
  const beforeNext = tasks.findIndex((t) => t.id === move.nextId)
  const at =
    afterPrevious !== -1 ? afterPrevious + 1 : beforeNext !== -1 ? beforeNext : tasks.length
  tasks.splice(at, 0, { ...moved, statusId: move.statusId })
  const updated = { ...target, tasks, total: changesColumn ? target.total + 1 : target.total }

  return withoutTask.some((c) => c.statusId === move.statusId)
    ? withoutTask.map((c) => (c.statusId === move.statusId ? updated : c))
    : [...withoutTask, updated]
}
