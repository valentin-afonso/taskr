import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { ColorDot } from '#/components/color-dot'
import { Button } from '#/components/ui/button'
import type { TaskOptions } from '#/features/tasks/task.functions'
import { cn } from '#/lib/utils'

// A column of the board: a drop zone (also when it is empty) holding the sortable cards, in board order.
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
      className="flex w-72 shrink-0 flex-col rounded-lg bg-sunken"
    >
      <header className="flex items-center gap-2 px-3 pt-2 pb-1">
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
            'm-1 flex min-h-24 flex-1 flex-col gap-2 rounded-md border border-transparent p-1 transition-colors',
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
