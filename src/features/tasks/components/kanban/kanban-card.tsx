import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, CalendarDays, GripVertical, Lock, MoreHorizontal } from 'lucide-react'
import type { KeyboardEventHandler, ReactNode } from 'react'

import { ColorDot } from '#/components/color-dot'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { UserAvatar } from '#/components/user-avatar'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { SubtaskProgress, TagChip, TaskTypeBadge } from '#/features/tasks/components/task-badges'
import type { TaskMove } from '#/features/tasks/kanban.rules'
import type { TaskOptions, TaskRow } from '#/features/tasks/task.functions'
import { formatTaskKey } from '#/features/tasks/task.rules'
import type { TaskSearch } from '#/features/tasks/task.schemas'
import { cn } from '#/lib/utils'

export type BoardLookups = {
  status: Map<string, TaskOptions['statuses'][number]>
  version: Map<string, TaskOptions['versions'][number]>
  tag: Map<string, TaskOptions['tags'][number]>
  person: Map<string, string>
}

// Moves offered by the card menu, the alternative to dragging (O-21 → D-54).
export type CardMoves = {
  up: TaskMove | null
  down: TaskMove | null
  // Other columns of the board, to move the card to their end.
  columns: { id: string; name: string; color: string; move: TaskMove }[]
  onMove: (move: TaskMove) => void
}

// What a card shows (F-15): key, type, title, tags, sub-task progress, due date, assignee. Also used, without the
// controls, for the card that follows the pointer while dragging.
export function TaskCard({
  task,
  projectKey,
  lookups,
  title,
  handle,
  menu,
  locked,
  className,
}: {
  task: TaskRow
  projectKey: string
  lookups: BoardLookups
  title: ReactNode
  handle?: ReactNode
  menu?: ReactNode
  locked: boolean
  className?: string
}) {
  const assignee = task.assigneeId ? lookups.person.get(task.assigneeId) : undefined
  const version = task.versionId ? lookups.version.get(task.versionId) : undefined
  const tags = task.tagIds.flatMap((id) => {
    const tag = lookups.tag.get(id)
    return tag ? [tag] : []
  })

  return (
    <article
      className={cn(
        'flex flex-col gap-2.5 rounded-md border bg-card p-3.5 text-sm text-card-foreground transition-colors hover:border-border-strong',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        {handle}
        <span className="font-mono text-xs text-muted-foreground">
          {formatTaskKey(projectKey, task.number)}
        </span>
        <TaskTypeBadge type={task.type} />
        <span className="flex-1" />
        {locked ? (
          <Lock aria-label="Locked: released version" className="size-3.5 text-muted-foreground" />
        ) : null}
        {menu}
      </div>
      <h3 className="leading-snug font-medium wrap-break-word">{title}</h3>
      {tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {tags.map((tag) => (
            <TagChip key={tag.id} tag={tag} />
          ))}
        </div>
      ) : null}
      {task.subtaskCount > 0 || task.dueDate || version || assignee ? (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <SubtaskProgress done={task.subtaskDone} total={task.subtaskCount} />
          {task.dueDate ? (
            <span className="inline-flex items-center gap-1" title="Due date">
              <CalendarDays aria-hidden className="size-3.5" />
              <span className="sr-only">Due</span>
              {task.dueDate}
            </span>
          ) : null}
          {version ? <span className="font-mono">{version.name}</span> : null}
          <span className="flex-1" />
          {assignee ? <UserAvatar name={assignee} /> : null}
        </div>
      ) : null}
    </article>
  )
}

// A card of the board: draggable with the mouse (anywhere on the card), by touch (after a short press) and with
// the keyboard (from its handle), and movable from its menu. A locked task (released version, D-45) stays put.
export function SortableTaskCard({
  task,
  projectRef,
  projectKey,
  search,
  lookups,
  locked,
  canMove,
  moves,
}: {
  task: TaskRow
  projectRef: ProjectRef
  projectKey: string
  search: TaskSearch
  lookups: BoardLookups
  locked: boolean
  canMove: boolean
  moves: CardMoves
}) {
  const movable = canMove && !locked
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: !movable })
  // Mouse and touch start a drag from anywhere on the card; the keyboard only from the handle, so that the links
  // and buttons of the card keep their own keys.
  // dnd-kit types its listeners as plain functions.
  const { onKeyDown, ...pointerListeners } = listeners ?? {}
  const onHandleKeyDown = onKeyDown as KeyboardEventHandler<HTMLButtonElement> | undefined
  const key = formatTaskKey(projectKey, task.number)

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...(movable ? pointerListeners : {})}
      // On a touch screen a card moves after a short press (TouchSensor): that press must not select its text or open
      // the callout of its link (2026-11-18).
      className={cn(
        'list-none',
        movable &&
          'cursor-grab touch-manipulation pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]',
      )}
    >
      <TaskCard
        task={task}
        projectKey={projectKey}
        lookups={lookups}
        locked={locked}
        className={cn(isDragging && 'border-dashed border-border-strong opacity-40')}
        title={
          <Link
            to="/w/$workspace/p/$project/tasks"
            params={projectRef}
            search={{ ...search, task: task.number }}
            className="hover:underline focus-visible:underline"
          >
            {task.title}
          </Link>
        }
        handle={
          movable ? (
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              onKeyDown={onHandleKeyDown}
              aria-label={`Move ${key}`}
              className="-ml-1 rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <GripVertical aria-hidden className="size-4" />
            </button>
          ) : null
        }
        menu={movable ? <CardMenu taskKey={key} moves={moves} /> : null}
      />
    </li>
  )
}

function CardMenu({ taskKey, moves }: { taskKey: string; moves: CardMoves }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-6"
          aria-label={`Actions for ${taskKey}`}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem disabled={!moves.up} onSelect={() => moves.up && moves.onMove(moves.up)}>
          <ArrowUp aria-hidden />
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!moves.down}
          onSelect={() => moves.down && moves.onMove(moves.down)}
        >
          <ArrowDown aria-hidden />
          Move down
        </DropdownMenuItem>
        {moves.columns.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
            {moves.columns.map((column) => (
              <DropdownMenuItem key={column.id} onSelect={() => moves.onMove(column.move)}>
                <ColorDot color={column.color} />
                {column.name}
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
