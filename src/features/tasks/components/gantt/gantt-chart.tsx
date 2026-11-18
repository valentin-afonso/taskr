import { type CSSProperties, useEffect, useId, useMemo, useRef, useState } from 'react'

import { Button } from '#/components/ui/button'
import { GanttBar, type GanttBarTone } from '#/features/tasks/components/gantt/gantt-bar'
import {
  type GanttDates,
  type GanttMilestone,
  type GanttZoom,
  ganttRange,
  ganttScale,
  ganttTicks,
  ganttZooms,
  isOverdue,
  xOf,
} from '#/features/tasks/gantt.rules'
import type { TaskOptions, TaskRow } from '#/features/tasks/task.functions'
import { formatTaskKey, isTaskLocked } from '#/features/tasks/task.rules'
import { type Day, formatMediumDay } from '#/lib/days'
import { cn } from '#/lib/utils'

const rowHeight = 40
const headerRow = 24
const milestoneRow = 22
const headerHeight = headerRow * 2 + milestoneRow

const zoomLabels: Record<GanttZoom, string> = { day: 'Day', week: 'Week', month: 'Month' }

// Today stands this far into the visible timeline when the chart opens or the zoom changes.
const todayOffset = 0.3

// The timeline of the Gantt view (F-17, P-05 → D-60): a task column on the left (sticky) and the timeline on the
// right, in one scroll container, so that both always scroll together; a sticky header (months, then days, weeks or
// months, then version milestones). Bars are absolutely placed divs over a background drawn with CSS gradients (one
// line per day or week) rather than one element per cell.
export function GanttChart({
  tasks,
  milestones,
  today,
  zoom,
  projectKey,
  options,
  canEdit,
  onZoomChange,
  onOpen,
  onSchedule,
}: {
  tasks: TaskRow[]
  milestones: GanttMilestone[]
  today: Day
  zoom: GanttZoom
  projectKey: string
  options: TaskOptions
  canEdit: boolean
  onZoomChange: (zoom: GanttZoom) => void
  onOpen: (number: number) => void
  onSchedule: (taskId: string, changes: Partial<GanttDates>) => void
}) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const labelColumnRef = useRef<HTMLDivElement>(null)
  const [announcement, setAnnouncement] = useState('')
  const instructionsId = useId()
  // The task whose dates the keyboard just saved: once the chart is refreshed its row may move (rows are sorted by
  // date), so the focus is given back to its bar.
  const refocusId = useRef<string | null>(null)

  const scale = useMemo(
    () =>
      ganttScale(
        ganttRange(
          tasks,
          milestones.map((m) => m.day),
          today,
          zoom,
        ),
        zoom,
      ),
    [tasks, milestones, today, zoom],
  )
  const ticks = useMemo(() => ganttTicks(scale, zoom), [scale, zoom])
  const statuses = useMemo(() => new Map(options.statuses.map((s) => [s.id, s])), [options])
  const versions = useMemo(() => new Map(options.versions.map((v) => [v.id, v])), [options])

  function scrollToToday(behavior: ScrollBehavior = 'auto') {
    const scroller = scrollerRef.current
    if (!scroller) return
    const visible = scroller.clientWidth - (labelColumnRef.current?.offsetWidth ?? 0)
    scroller.scrollTo({ left: xOf(scale, today) - visible * todayOffset, behavior })
  }

  // Opens on today, and comes back to it when the zoom changes (the old position means nothing at another scale).
  // biome-ignore lint/correctness/useExhaustiveDependencies: on the first render and on zoom changes only
  useEffect(() => scrollToToday(), [zoom])

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs each time the rows are refreshed, on purpose
  useEffect(() => {
    const id = refocusId.current
    if (!id || document.activeElement !== document.body) return
    refocusId.current = null
    scrollerRef.current
      ?.querySelector<HTMLElement>(`[data-gantt-row="${id}"] [data-gantt-bar]`)
      ?.focus({ preventScroll: false })
  }, [tasks])

  const dayWidth = scale.dayWidth
  const background: CSSProperties =
    zoom === 'day'
      ? {
          // Day lines, and the week-end shaded (the timeline starts on a Monday).
          backgroundImage: `linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to right, transparent ${5 * dayWidth}px, color-mix(in oklab, var(--muted) 80%, transparent) ${5 * dayWidth}px)`,
          backgroundSize: `${dayWidth}px 100%, ${7 * dayWidth}px 100%`,
        }
      : zoom === 'week'
        ? {
            backgroundImage: 'linear-gradient(to right, var(--border) 1px, transparent 1px)',
            backgroundSize: `${7 * dayWidth}px 100%`,
          }
        : {}
  const todayX = xOf(scale, today) + dayWidth / 2

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <fieldset className="flex rounded-md border bg-sunken p-0.5">
          <legend className="sr-only">Zoom</legend>
          {ganttZooms.map((z) => (
            <Button
              key={z}
              size="sm"
              variant="ghost"
              aria-pressed={zoom === z}
              className="h-7 rounded-sm text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:outline aria-pressed:outline-1 aria-pressed:outline-border"
              onClick={() => onZoomChange(z)}
            >
              {zoomLabels[z]}
            </Button>
          ))}
        </fieldset>
        <Button size="sm" variant="outline" className="h-8" onClick={() => scrollToToday('smooth')}>
          Today
        </Button>
        <GanttLegend className="sm:ml-auto" />
      </div>

      <div
        ref={scrollerRef}
        className="max-h-[70svh] overflow-auto rounded-lg border bg-card [--gantt-label:9rem] sm:[--gantt-label:16rem] xl:[--gantt-label:22rem]"
      >
        {/* `w-max`: the grid is as wide as its columns, so that the sticky task column can follow the whole scroll
            (a sticky element stays inside its parent). */}
        <div
          className="grid w-max"
          style={{ gridTemplateColumns: `var(--gantt-label) ${scale.width}px` }}
        >
          <div
            ref={labelColumnRef}
            className="sticky top-0 left-0 z-30 flex items-end border-r border-b bg-card px-4 pb-1.5 text-xs font-medium text-muted-foreground"
            style={{ height: headerHeight }}
          >
            Task
          </div>

          <div
            aria-hidden
            className="sticky top-0 z-20 border-b bg-card"
            style={{ height: headerHeight }}
          >
            <div className="relative border-b" style={{ height: headerRow }}>
              {ticks.major.map((t) => (
                <span
                  key={t.day}
                  className="absolute inset-y-0 truncate border-l px-1.5 text-xs leading-6 font-medium"
                  style={{ left: t.x, width: t.width }}
                >
                  {t.label}
                </span>
              ))}
            </div>
            <div className="relative border-b" style={{ height: headerRow }}>
              {ticks.minor.map((t) => (
                <span
                  key={t.day}
                  className={cn(
                    'absolute inset-y-0 truncate border-l text-[11px] leading-6 text-muted-foreground',
                    zoom === 'day' ? 'text-center' : 'px-1.5',
                    t.day === today && 'font-semibold text-foreground',
                  )}
                  style={{ left: t.x, width: t.width }}
                >
                  {t.label}
                </span>
              ))}
            </div>
            <div className="relative" style={{ height: milestoneRow }}>
              {milestones.map((m) => (
                <span
                  key={m.id}
                  title={`${m.name} · ${m.released ? 'released' : 'target'} ${formatMediumDay(m.day)}`}
                  className="absolute top-1/2 flex -translate-y-1/2 items-center gap-1 text-[11px] whitespace-nowrap"
                  style={{ left: xOf(scale, m.day) + dayWidth / 2 - 4 }}
                >
                  <span
                    className={cn(
                      'size-2 rotate-45',
                      m.released ? 'bg-foreground' : 'border border-foreground bg-background',
                    )}
                  />
                  <span className="font-mono">{m.name}</span>
                </span>
              ))}
            </div>
          </div>

          <ul className="sticky left-0 z-10 border-r bg-card" aria-label="Tasks">
            {tasks.map((t) => (
              <li
                key={t.id}
                className="flex items-center border-b px-4 text-sm"
                style={{ height: rowHeight }}
              >
                <button
                  type="button"
                  className="flex min-w-0 items-center gap-2 text-left hover:underline"
                  onClick={() => onOpen(t.number)}
                >
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {formatTaskKey(projectKey, t.number)}
                  </span>
                  <span className="truncate">{t.title}</span>
                </button>
              </li>
            ))}
          </ul>

          <div
            className="relative"
            style={{ height: tasks.length * rowHeight, ...background }}
            onPointerDown={() => {
              refocusId.current = null
            }}
          >
            {zoom === 'month'
              ? ticks.minor.map((t) => (
                  <span
                    key={t.day}
                    aria-hidden
                    className="absolute inset-y-0 border-l"
                    style={{ left: t.x }}
                  />
                ))
              : null}
            {milestones.map((m) => (
              <span
                key={m.id}
                aria-hidden
                className={cn(
                  'absolute inset-y-0 border-l border-foreground/50',
                  !m.released && 'border-dashed',
                )}
                style={{ left: xOf(scale, m.day) + dayWidth / 2 - 1 }}
              />
            ))}
            <span
              aria-hidden
              className="absolute inset-y-0 z-[1] w-0.5 bg-foreground"
              style={{ left: todayX - 1 }}
            />
            {tasks.map((t, i) => {
              const status = statuses.get(t.statusId)
              const done = status?.category === 'done'
              const locked = isTaskLocked(
                t.versionId ? (versions.get(t.versionId)?.status ?? null) : null,
              )
              const tone: GanttBarTone = done
                ? 'done'
                : isOverdue(t.dueDate, today, done)
                  ? 'overdue'
                  : 'default'
              return (
                <div
                  key={t.id}
                  data-gantt-row={t.id}
                  className="absolute inset-x-0 border-b"
                  style={{ top: i * rowHeight, height: rowHeight }}
                >
                  <GanttBar
                    dates={t}
                    scale={scale}
                    label={formatTaskKey(projectKey, t.number)}
                    title={t.title}
                    statusColor={status?.color ?? null}
                    tone={tone}
                    locked={locked}
                    editable={canEdit && !locked}
                    instructionsId={instructionsId}
                    onOpen={() => onOpen(t.number)}
                    onSchedule={(changes) => onSchedule(t.id, changes)}
                    onAnnounce={setAnnouncement}
                    onKeyboardSave={() => {
                      refocusId.current = t.id
                    }}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <p id={instructionsId} className="sr-only">
        Press Enter to open the task. Left and right arrows move it by one day; with Shift, they
        change its due date.
      </p>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}

function GanttLegend({ className }: { className?: string }) {
  return (
    <ul
      className={cn(
        'flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground',
        className,
      )}
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-5 rounded-sm border border-foreground bg-muted" />
        Start to due
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2 rotate-45 bg-foreground" />
        Due date only
      </li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="h-2.5 w-5 rounded-sm border border-foreground bg-[image:repeating-linear-gradient(135deg,rgb(0_0_0/0.3)_0_1px,transparent_1px_6px)]"
        />
        Overdue
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-5 rounded-sm border border-border-strong" />
        Done
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-0.5 bg-foreground" />
        Today
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2 rotate-45 border border-foreground bg-background" />
        Planned version
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2 rotate-45 bg-foreground" />
        Released version
      </li>
    </ul>
  )
}
