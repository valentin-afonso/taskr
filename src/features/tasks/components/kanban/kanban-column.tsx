import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { ColorDot } from '#/components/color-dot'
import { Button } from '#/components/ui/button'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { cn } from '#/lib/utils'

// A column of the board: a drop zone (also when it is empty) holding the sortable cards, in board order. The columns
// share the width of the page (18rem to 26rem each); beyond that, the board scrolls.
export function KanbanColumn({
  status,
  taskIds,
  total,
  canLoadMore,
  onLoadMore,
  onCreate,
  children,
}: {
  status: TaskOptions['statuses'][number]
  taskIds: string[]
  // Matching tasks of the column, loaded or not.
  total: number
  canLoadMore: boolean
  onLoadMore: () => void
  onCreate?: () => void
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.id })
  const headingId = `board-column-${status.id}`

  return (
    <section
      aria-labelledby={headingId}
      // Phones (2026-11-18): the board swipes column by column (snap, KanbanBoard), the next one peeking at the edge.
      className="flex max-w-104 min-w-72 flex-1 basis-0 flex-col rounded-lg bg-sunken max-md:min-w-[min(18rem,100vw_-_4rem)] max-md:snap-start"
    >
      <header className="flex items-center gap-2 px-3.5 pt-3 pb-1.5">
        <ColorDot color={status.color} />
        <h2 id={headingId} className="truncate text-sm font-semibold">
          {status.name}
        </h2>
        <span className="text-xs text-muted-foreground" title="Tasks in this column">
          {total}
        </span>
        <span className="flex-1" />
        {onCreate ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label={`New task in ${status.name}`}
            onClick={onCreate}
          >
            <Plus aria-hidden />
          </Button>
        ) : null}
      </header>
      <SortableContext id={status.id} items={taskIds} strategy={verticalListSortingStrategy}>
        <ol
          ref={setNodeRef}
          aria-labelledby={headingId}
          className={cn(
            'm-1.5 flex min-h-24 flex-1 flex-col gap-2.5 rounded-md border border-transparent p-1 transition-colors',
            isOver && 'border-dashed border-foreground bg-muted',
          )}
        >
          {children}
          {taskIds.length === 0 ? (
            <li className="list-none rounded-md border border-dashed border-border-strong px-3 py-6 text-center text-xs text-muted-foreground">
              No tasks
            </li>
          ) : null}
        </ol>
      </SortableContext>
      {canLoadMore ? (
        <div className="px-2 pb-2">
          <Button variant="ghost" size="sm" className="w-full" onClick={onLoadMore}>
            Load more ({total - taskIds.length} left)
          </Button>
        </div>
      ) : null}
    </section>
  )
}
