import {
  type Announcements,
  closestCorners,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'

import { LoadingRegion } from '#/components/loading'
import type { ProjectRef } from '#/features/projects/project.schemas'
import {
  type BoardLookups,
  type CardMoves,
  SortableTaskCard,
  TaskCard,
} from '#/features/tasks/components/kanban/kanban-card'
import { KanbanColumn } from '#/features/tasks/components/kanban/kanban-column'
import { useMoveTask } from '#/features/tasks/components/kanban/use-move-task'
import { KanbanSkeleton } from '#/features/tasks/components/task-skeletons'
import {
  type BoardLimits,
  boardColumnLimit,
  boardColumnMaxLimit,
  type ColumnItems,
  columnItems,
  columnOf,
  isSamePlace,
  moveToColumn,
  moveToEnd,
  placeOf,
  reorderInColumn,
  stepMove,
} from '#/features/tasks/kanban.rules'
import type { TaskOptions, TaskRow } from '#/features/tasks/task.functions'
import { boardQuery } from '#/features/tasks/task.queries'
import { formatTaskKey, isTaskLocked } from '#/features/tasks/task.rules'
import { filtersOf, type TaskSearch } from '#/features/tasks/task.schemas'
import { cn } from '#/lib/utils'

const screenReaderInstructions = {
  draggable:
    'To move a task, press Space or Enter on its handle. Use the arrow keys to move it within a column or to ' +
    'another column, then press Space or Enter to drop it, or Escape to cancel. The actions menu of the card ' +
    'offers the same moves.',
}

// Kanban view (F-15, P-04 → D-54): one column per status of the project, cards in their order. Drag and drop with
// dnd-kit (mouse, touch, keyboard, with announcements for screen readers), card menu as an alternative, "Load
// more" beyond 100 cards per column. The server places the card between its neighbors (moveTask).
export function KanbanBoard({
  projectRef,
  projectKey,
  options,
  search,
  canMove,
  onCreateIn,
}: {
  projectRef: ProjectRef
  projectKey: string
  options: TaskOptions
  search: TaskSearch
  canMove: boolean
  // Opens the creation form for a column; absent when the viewer cannot create tasks.
  onCreateIn?: (statusId: string) => void
}) {
  const filters = filtersOf(search)
  const [limits, setLimits] = useState<BoardLimits>({})
  // The loader fills the cache for the default limits; "Load more" keeps the board on screen while it loads.
  const { data: board, isError } = useQuery({
    ...boardQuery(projectRef, filters, limits),
    placeholderData: keepPreviousData,
  })
  const move = useMoveTask(projectRef)

  // A status filter shows its column only: the other columns would stay empty.
  const statuses = useMemo(
    () => options.statuses.filter((s) => !filters.status || s.id === filters.status),
    [options.statuses, filters.status],
  )
  const lookups = useMemo<BoardLookups>(
    () => ({
      status: new Map(options.statuses.map((s) => [s.id, s])),
      version: new Map(options.versions.map((v) => [v.id, v])),
      tag: new Map(options.tags.map((t) => [t.id, t])),
      person: new Map(options.people.map((p) => [p.userId, p.name])),
    }),
    [options],
  )
  const columns = board?.columns ?? []
  const taskById = useMemo(
    () => new Map(columns.flatMap((c) => c.tasks.map((t) => [t.id, t] as const))),
    [columns],
  )
  const serverItems = useMemo(
    () =>
      columnItems(
        statuses.map((s) => s.id),
        columns,
      ),
    [statuses, columns],
  )

  // Order of the cards while dragging, and right after a drop until the cache has the optimistic move.
  const [localItems, setLocalItems] = useState<ColumnItems | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const itemsBeforeDrag = useRef<ColumnItems>(serverItems)
  const waitingForCache = useRef(false)
  const items = localItems ?? serverItems

  useEffect(() => {
    // The optimistic move (or the server answer) reached the cache: the board follows it again.
    if (board && waitingForCache.current) {
      waitingForCache.current = false
      setLocalItems(null)
    }
  }, [board])

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // A short press, so that a swipe still scrolls the board on a phone.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const isLocked = (task: TaskRow) =>
    isTaskLocked(task.versionId ? (lookups.version.get(task.versionId)?.status ?? null) : null)
  const keyOf = (id: UniqueIdentifier) => {
    const task = taskById.get(String(id))
    return task ? formatTaskKey(projectKey, task.number) : 'The task'
  }
  const columnName = (id: UniqueIdentifier) => {
    const statusId = columnOf(localItems ?? items, String(id))
    return statusId ? (lookups.status.get(statusId)?.name ?? 'a column') : 'a column'
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${keyOf(active.id)} in ${columnName(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${keyOf(active.id)} is over ${columnName(over.id)}.`
        : `${keyOf(active.id)} is no longer over a column.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${keyOf(active.id)} was dropped in ${columnName(over.id)}.`
        : `${keyOf(active.id)} was dropped back in place.`,
    onDragCancel: ({ active }) => `Moving ${keyOf(active.id)} was cancelled.`,
  }

  function onDragStart({ active }: DragStartEvent) {
    itemsBeforeDrag.current = items
    setLocalItems(items)
    setActiveId(String(active.id))
  }

  // Entering another column: the card moves there right away, above or below the card it is over.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const activeKey = String(active.id)
    const overKey = String(over.id)
    setLocalItems((previous) => {
      const current = previous ?? items
      const from = columnOf(current, activeKey)
      const to = columnOf(current, overKey)
      if (!from || !to || from === to) return current
      const target = current[to]
      const overIndex = target.indexOf(overKey)
      const dragged = active.rect.current.translated
      const below = dragged !== null && dragged.top > over.rect.top + over.rect.height / 2
      const index = overIndex === -1 ? target.length : overIndex + (below ? 1 : 0)
      return moveToColumn(current, activeKey, to, index)
    })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null)
    const activeKey = String(active.id)
    let final = localItems ?? items
    if (over) {
      const overKey = String(over.id)
      if (overKey !== columnOf(final, overKey)) final = reorderInColumn(final, activeKey, overKey)
    }
    const place = over ? placeOf(final, activeKey) : null
    if (!place || isSamePlace(itemsBeforeDrag.current, place)) {
      setLocalItems(null)
      return
    }
    setLocalItems(final)
    waitingForCache.current = true
    move(place)
  }

  function onDragCancel() {
    setActiveId(null)
    setLocalItems(null)
  }

  const activeTask = activeId ? taskById.get(activeId) : undefined

  // No board yet: the loader of /tasks fills it first, so this is a fallback that should not show (2026-11-17).
  if (!board) {
    return isError ? (
      <p className="text-sm text-muted-foreground">
        The board could not be loaded. Reload the page.
      </p>
    ) : (
      <LoadingRegion label="Loading the board">
        <KanbanSkeleton />
      </LoadingRegion>
    )
  }

  return (
    <DndContext
      // A fixed id, used by dnd-kit as the id of the screen reader instructions (aria-describedby of the handles):
      // without it, the generated id differs between SSR and hydration.
      id="task-board-instructions"
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{ announcements, screenReaderInstructions }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      {/* Scrolls under the page gutters (--page-gutter, AppShell). `relative`: the sr-only texts of the cards
          (absolute) are placed and clipped in it, instead of widening the page. On phones a swipe stops on a column
          (snap, 2026-11-18), except during a drag, where the auto-scroll of dnd-kit must move freely. */}
      <div
        className={cn(
          'relative -mx-(--page-gutter) overflow-x-auto px-(--page-gutter) pb-4',
          activeId === null &&
            'max-md:snap-x max-md:snap-mandatory max-md:scroll-px-(--page-gutter)',
        )}
      >
        <div className="flex items-start gap-4">
          {statuses.map((status) => {
            const column = columns.find((c) => c.statusId === status.id)
            const ids = items[status.id] ?? []
            const limit = limits[status.id] ?? boardColumnLimit
            return (
              <KanbanColumn
                key={status.id}
                status={status}
                taskIds={ids}
                total={column?.total ?? ids.length}
                canLoadMore={(column?.hasMore ?? false) && limit < boardColumnMaxLimit}
                onLoadMore={() =>
                  setLimits((current) => ({
                    ...current,
                    [status.id]: Math.min(limit + boardColumnLimit, boardColumnMaxLimit),
                  }))
                }
                onCreate={onCreateIn ? () => onCreateIn(status.id) : undefined}
              >
                {ids.map((id) => {
                  const task = taskById.get(id)
                  if (!task) return null
                  const moves: CardMoves = {
                    up: stepMove(items, id, 'up'),
                    down: stepMove(items, id, 'down'),
                    columns: statuses
                      .filter((s) => s.id !== status.id)
                      .map((s) => ({ ...s, move: moveToEnd(id, s.id) })),
                    onMove: move,
                  }
                  return (
                    <SortableTaskCard
                      key={id}
                      task={task}
                      projectRef={projectRef}
                      projectKey={projectKey}
                      search={search}
                      lookups={lookups}
                      locked={isLocked(task)}
                      canMove={canMove}
                      moves={moves}
                    />
                  )
                })}
              </KanbanColumn>
            )
          })}
        </div>
      </div>
      <DragOverlay>
        {activeTask ? (
          <TaskCard
            task={activeTask}
            projectKey={projectKey}
            lookups={lookups}
            locked={false}
            title={activeTask.title}
            className="w-68 rotate-1 cursor-grabbing border-foreground shadow-float hover:border-foreground"
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
