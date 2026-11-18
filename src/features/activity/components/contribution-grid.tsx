import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { HoverCard, HoverCardContent, HoverCardTrigger } from '#/components/ui/hover-card'
import {
  type Activity,
  type ActivityLevel,
  buildActivityGrid,
  type GridCell,
  gridWeeks,
} from '#/features/activity/activity.rules'
import { formatDay } from '#/lib/days'
import { cn } from '#/lib/utils'

// A grey ramp, light to dark (P-19: 5 levels, --chart-5 to --chart-1). Level 0 is a near-white "nothing"; the
// lightest active step (#b3b3b3) clears 2:1 against the white card, and lightness is monotone.
const levelClasses: Record<ActivityLevel, string> = {
  0: 'fill-chart-5',
  1: 'fill-chart-4',
  2: 'fill-chart-3',
  3: 'fill-chart-2',
  4: 'fill-chart-1',
}

const cell = 11
const gap = 2
const step = cell + gap
const left = 30 // weekday labels
const top = 16 // month labels
const width = left + gridWeeks * step
const height = top + 7 * step
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// Every other day is labelled, like most contribution grids.
const weekdayLabels = ['Mon', '', 'Wed', '', 'Fri', '', '']

type Position = { week: number; day: number }

// Contribution grid (F-21, F-22): a year of days, one column per week. Keyboard: Tab enters the grid on today,
// arrow keys move by day (up / down) and week (left / right), Home / End go to the first / last day.
export function ContributionGrid({
  activity,
  unit,
  label,
  controls,
}: {
  activity: Activity
  // What a day counts, singular and plural: ['task', 'tasks'].
  unit: [string, string]
  // Accessible name of the grid.
  label: string
  // Shown under the grid, on the side opposite to the legend (the project filter of the profile, D-71).
  controls?: ReactNode
}) {
  const grid = useMemo(() => buildActivityGrid(activity), [activity])
  const last = useMemo(() => lastPosition(grid.weeks), [grid])
  const [focus, setFocus] = useState<Position>(last)
  // The hovered or focused day, shown in the hover card.
  const [shown, setShown] = useState<{ cell: GridCell; at: Position } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)

  // The data changed (filter, time zone): start again from today.
  useEffect(() => setFocus(last), [last])

  // On a narrow screen, show the most recent weeks first.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const amount = (c: GridCell) =>
    `${c.count === 0 ? 'No' : c.count} ${c.count === 1 ? unit[0] : unit[1]}`
  const describe = (c: GridCell) => `${amount(c)} on ${formatDay(c.day)}`

  function move(to: Position) {
    const target = grid.weeks[to.week]?.[to.day]
    if (!target) return
    setFocus(to)
    setShown({ cell: target, at: to })
    svg.current
      ?.querySelector<SVGRectElement>(`[data-week="${to.week}"][data-day="${to.day}"]`)
      ?.focus()
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const moves: Record<string, Position> = {
      ArrowLeft: { week: focus.week - 1, day: focus.day },
      ArrowRight: { week: focus.week + 1, day: focus.day },
      ArrowUp: { week: focus.week, day: focus.day - 1 },
      ArrowDown: { week: focus.week, day: focus.day + 1 },
      Home: { week: 0, day: 0 },
      End: last,
    }
    const to = moves[event.key]
    if (!to) return
    event.preventDefault()
    move(to)
  }

  // Focus left the grid: hide the card (moving from cell to cell keeps it).
  function onBlur(event: FocusEvent<SVGSVGElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setShown(null)
  }

  return (
    <div className="flex flex-col gap-2">
      <div ref={scroller} className="overflow-x-auto">
        <div className="relative w-fit">
          {/* One hover card for the whole grid (2026-11-17), anchored on an invisible box moved over the hovered or
              focused day. It repeats the day for sighted users; screen readers read the label of the cell. */}
          <HoverCard
            open={shown !== null}
            onOpenChange={(open) => {
              if (!open) setShown(null)
            }}
          >
            <HoverCardTrigger asChild>
              <span
                aria-hidden
                className="pointer-events-none absolute"
                style={{
                  left: left + (shown?.at.week ?? 0) * step,
                  top: top + (shown?.at.day ?? 0) * step,
                  width: cell,
                  height: cell,
                }}
              />
            </HoverCardTrigger>
            <HoverCardContent
              side="top"
              sideOffset={6}
              // The anchor moves from day to day: follow it on every frame while the card is open.
              updatePositionStrategy="always"
              aria-hidden
              className="pointer-events-none flex w-auto flex-col px-2.5 py-1.5 text-xs"
            >
              {shown ? (
                <>
                  <span className="font-medium">{amount(shown.cell)}</span>
                  <span className="text-muted-foreground">{formatDay(shown.cell.day)}</span>
                </>
              ) : null}
            </HoverCardContent>
          </HoverCard>
          {/* biome-ignore lint/a11y/useSemanticElements: an SVG grid has no table elements to use instead. */}
          <svg
            ref={svg}
            // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA grid pattern, its cells are focusable and navigable with the arrow keys.
            role="grid"
            aria-label={label}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="block"
            onKeyDown={onKeyDown}
            onBlur={onBlur}
            onMouseLeave={() => setShown(null)}
          >
            <g aria-hidden className="fill-muted-foreground text-2xs">
              {grid.months.map((m) => (
                <text key={m.week} x={left + m.week * step} y={10}>
                  {m.label}
                </text>
              ))}
              {weekdayLabels.map((name, d) =>
                name ? (
                  <text key={name} x={0} y={top + d * step + cell - 2}>
                    {name}
                  </text>
                ) : null,
              )}
            </g>
            {weekdays.map((weekday, d) => (
              // One ARIA row per weekday, one cell per week.
              // biome-ignore lint/a11y/useSemanticElements: an SVG grid has no table elements to use instead.
              <g key={weekday} role="row">
                {grid.weeks.map((week, w) => {
                  const c = week[d]
                  if (!c) return null
                  const focused = focus.week === w && focus.day === d
                  return (
                    // biome-ignore lint/a11y/useSemanticElements: see the row above.
                    <rect
                      key={c.day}
                      role="gridcell"
                      tabIndex={focused ? 0 : -1}
                      aria-label={describe(c)}
                      data-week={w}
                      data-day={d}
                      x={left + w * step}
                      y={top + d * step}
                      width={cell}
                      height={cell}
                      rx={1}
                      className={cn(
                        levelClasses[c.level],
                        'outline-none focus-visible:stroke-background focus-visible:stroke-2 focus-visible:outline-2 focus-visible:outline-foreground',
                      )}
                      onMouseEnter={() => setShown({ cell: c, at: { week: w, day: d } })}
                      onFocus={() => {
                        setFocus({ week: w, day: d })
                        setShown({ cell: c, at: { week: w, day: d } })
                      }}
                    />
                  )
                })}
              </g>
            ))}
          </svg>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {controls}
        <span aria-hidden className="ml-auto flex items-center gap-1">
          Less
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <svg key={level} width={cell} height={cell} aria-hidden>
              <rect width={cell} height={cell} rx={1} className={levelClasses[level]} />
            </svg>
          ))}
          More
        </span>
      </div>
    </div>
  )
}

function lastPosition(weeks: (GridCell | null)[][]): Position {
  const week = weeks.length - 1
  const day = (weeks[week] ?? []).reduce((found, c, d) => (c ? d : found), 0)
  return { week, day }
}
