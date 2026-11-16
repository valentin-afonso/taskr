import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { ColorDot } from '#/components/color-dot'
import {
  datesChanges,
  describeDates,
  draggedDates,
  type GanttDates,
  type GanttDragMode,
  type GanttScale,
  ganttShape,
  geometryOf,
} from '#/features/tasks/gantt.rules'
import { cn } from '#/lib/utils'

export type GanttBarTone = 'default' | 'done' | 'overdue'

// Monochrome tones (restyle 2026-11-16): grey fill with a black border, done is hollow and grey, overdue is hatched.
const barTones: Record<GanttBarTone, string> = {
  default: 'border-foreground bg-muted',
  done: 'border-border-strong bg-background text-muted-foreground',
  overdue:
    'border-foreground bg-background bg-[image:repeating-linear-gradient(135deg,rgb(0_0_0/0.3)_0_1px,transparent_1px_6px)]',
}
// Open bars (start only) fade out to the right: they have no end yet.
const openTones: Record<GanttBarTone, string> = {
  default: 'from-border-strong/70 to-transparent',
  done: 'from-muted to-transparent',
  overdue: 'from-foreground/35 to-transparent',
}
// Due date only: solid black, hollow grey when done, doubled by an outline when overdue.
const diamondTones: Record<GanttBarTone, string> = {
  default: 'bg-foreground',
  done: 'border border-border-strong bg-background',
  overdue: 'bg-foreground outline outline-1 outline-offset-2 outline-foreground',
}

// Below this width the title is written after the bar instead of inside it.
const titleInsideMin = 96
// A pointer must travel this far before a press becomes a drag (a click opens the task).
const dragThreshold = 4
// Keyboard changes are saved once the keys rest, so that five presses make one change (and one history event).
const keyboardSaveDelay = 800

// One task on the timeline (F-17, D-60): a bar, an open bar or a diamond. Mouse and pen drag it (body: move, edges:
// start / due); the keyboard moves it with the arrow keys (Shift: due date). Touch only opens it (a swipe scrolls
// the chart). The new dates stay on screen while they are saved (`preview`), until the cache has them.
export function GanttBar({
  dates: stored,
  scale,
  label,
  title,
  statusColor,
  tone,
  locked,
  editable,
  instructionsId,
  onOpen,
  onSchedule,
  onAnnounce,
  onKeyboardSave,
}: {
  dates: GanttDates
  scale: GanttScale
  // "TSK-4 Fix the login": the accessible name.
  label: string
  title: string
  statusColor: string | null
  tone: GanttBarTone
  locked: boolean
  editable: boolean
  instructionsId: string
  onOpen: () => void
  onSchedule: (changes: Partial<GanttDates>) => void
  onAnnounce: (message: string) => void
  // The keyboard saved new dates: the chart gives the focus back if the row moves.
  onKeyboardSave: () => void
}) {
  const [drag, setDrag] = useState<{ mode: GanttDragMode; delta: number } | null>(null)
  const [preview, setPreview] = useState<GanttDates | null>(null)
  const pointer = useRef<{ id: number; x: number; mode: GanttDragMode; moved: boolean } | null>(
    null,
  )
  const suppressClick = useRef(false)
  const saveTimer = useRef<number | undefined>(undefined)

  // The cache has new dates (saved, refused and reverted, or refreshed): the preview is over.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the stored dates change, on purpose
  useEffect(() => {
    setPreview(null)
  }, [stored.startDate, stored.dueDate])

  const base = preview ?? stored
  const dates = drag ? draggedDates(base, drag.mode, drag.delta) : base

  // Latest values for the delayed keyboard save.
  const latest = useRef({ stored, preview, onSchedule, onKeyboardSave })
  useLayoutEffect(() => {
    latest.current = { stored, preview, onSchedule, onKeyboardSave }
  })

  const flush = () => {
    window.clearTimeout(saveTimer.current)
    saveTimer.current = undefined
    const current = latest.current
    if (!current.preview) return
    const changes = datesChanges(current.stored, current.preview)
    if (!changes) {
      setPreview(null)
      return
    }
    current.onKeyboardSave()
    current.onSchedule(changes)
  }
  // A pending keyboard change is saved if the bar goes away (filter, view change).
  // biome-ignore lint/correctness/useExhaustiveDependencies: on unmount only
  useEffect(() => () => flush(), [])

  const shape = ganttShape(dates)
  if (!shape) return null
  const geometry = geometryOf(scale, shape)

  function finish(next: GanttDates) {
    const changes = datesChanges(stored, next)
    if (!changes) return
    setPreview(next)
    onSchedule(changes)
    onAnnounce(`${label}: ${describeDates(next)}`)
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!editable || event.button !== 0 || event.pointerType === 'touch') return
    flush()
    const edge = (event.target as HTMLElement).closest<HTMLElement>('[data-edge]')?.dataset.edge
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      mode: edge === 'start' || edge === 'end' ? edge : 'move',
      moved: false,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    const dx = event.clientX - p.x
    if (!p.moved && Math.abs(dx) < dragThreshold) return
    p.moved = true
    const delta = Math.round(dx / scale.dayWidth)
    setDrag((d) => (d && d.delta === delta ? d : { mode: p.mode, delta }))
  }

  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    pointer.current = null
    setDrag(null)
    if (!p.moved) return
    suppressClick.current = true
    finish(draggedDates(base, p.mode, Math.round((event.clientX - p.x) / scale.dayWidth)))
  }

  function cancelDrag() {
    pointer.current = null
    setDrag(null)
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && pointer.current) {
      event.preventDefault()
      suppressClick.current = pointer.current.moved
      cancelDrag()
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    if (!editable) return
    event.preventDefault()
    const next = draggedDates(
      base,
      event.shiftKey ? 'end' : 'move',
      event.key === 'ArrowRight' ? 1 : -1,
    )
    if (next === base) return
    setPreview(next)
    onAnnounce(describeDates(next))
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(flush, keyboardSaveDelay)
  }

  const described = `${label}. ${describeDates(dates)}${tone === 'overdue' ? ', overdue' : ''}${
    tone === 'done' ? ', done' : ''
  }${locked ? '. Locked: its version is released' : ''}`
  const titleInside = shape.kind === 'bar' && geometry.width >= titleInsideMin
  const isOpen = shape.kind === 'bar' && shape.open

  return (
    <>
      <button
        type="button"
        data-gantt-bar=""
        aria-label={described}
        aria-describedby={editable ? instructionsId : undefined}
        title={`${label}\n${describeDates(dates)}`}
        className={cn(
          'absolute top-1/2 flex h-6 -translate-y-1/2 items-center outline-none',
          shape.kind === 'bar' &&
            cn('rounded-sm border px-1.5 text-xs', barTones[tone], isOpen && 'border-r-0'),
          isOpen && cn('rounded-r-none bg-linear-to-r', openTones[tone]),
          shape.kind === 'diamond' && 'justify-center rounded-sm',
          editable
            ? drag
              ? 'z-10 cursor-grabbing shadow-float'
              : 'cursor-grab'
            : 'cursor-pointer',
        )}
        style={{ left: geometry.left, width: geometry.width }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={() => {
          if (pointer.current) cancelDrag()
        }}
        onKeyDown={onKeyDown}
        onBlur={flush}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          onOpen()
        }}
      >
        {shape.kind === 'diamond' ? (
          <span aria-hidden className={cn('size-2.5 rotate-45', diamondTones[tone])} />
        ) : (
          <span aria-hidden className="flex min-w-0 items-center gap-1">
            {geometry.cutStart ? <ChevronLeft className="size-3 shrink-0" /> : null}
            {statusColor && geometry.width >= 40 ? (
              <ColorDot color={statusColor} className="size-2 shrink-0" />
            ) : null}
            {locked && geometry.width >= 40 ? <Lock className="size-3 shrink-0" /> : null}
            {titleInside ? <span className="truncate">{title}</span> : null}
          </span>
        )}
        {geometry.cutEnd && shape.kind === 'bar' ? (
          <ChevronRight aria-hidden className="ml-auto size-3 shrink-0" />
        ) : null}
        {editable && shape.kind === 'bar' ? (
          <>
            <span
              aria-hidden
              data-edge="start"
              className="absolute inset-y-0 -left-1 w-2.5 cursor-ew-resize"
            />
            <span
              aria-hidden
              data-edge="end"
              className="absolute inset-y-0 -right-1 w-2.5 cursor-ew-resize"
            />
          </>
        ) : null}
      </button>
      {titleInside ? null : (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 flex max-w-56 -translate-y-1/2 items-center gap-1 truncate text-xs text-muted-foreground"
          style={{ left: geometry.left + geometry.width + 6 }}
        >
          {locked ? <Lock className="size-3 shrink-0" /> : null}
          <span className="truncate">{title}</span>
        </span>
      )}
    </>
  )
}
