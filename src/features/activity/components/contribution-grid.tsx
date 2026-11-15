import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'

import {
  type Activity,
  type ActivityLevel,
  buildActivityGrid,
  type GridCell,
  gridWeeks,
} from '#/features/activity/activity.rules'
import { formatDay } from '#/lib/days'
import { cn } from '#/lib/utils'

// One hue, light to dark (P-19: 5 levels). Level 0 is a neutral "nothing". Ramps checked for contrast against the
// card (the lightest active step clears 2:1) and monotone lightness, in light and dark mode.
const levelClasses: Record<ActivityLevel, string> = {
  0: 'fill-zinc-100 dark:fill-zinc-800',
  1: 'fill-emerald-500 dark:fill-emerald-800',
  2: 'fill-emerald-600 dark:fill-emerald-700',
  3: 'fill-emerald-800 dark:fill-emerald-500',
  4: 'fill-emerald-950 dark:fill-emerald-300',
}

const cell = 11
const gap = 3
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
}: {
  activity: Activity
  // What a day counts, singular and plural: ['task', 'tasks'].
  unit: [string, string]
  // Accessible name of the grid.
  label: string
}) {
  const grid = useMemo(() => buildActivityGrid(activity), [activity])
  const last = useMemo(() => lastPosition(grid.weeks), [grid])
  const [focus, setFocus] = useState<Position>(last)
  const [shown, setShown] = useState<GridCell | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)

  // The data changed (filter, time zone): start again from today.
  useEffect(() => setFocus(last), [last])

  // On a narrow screen, show the most recent weeks first.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const describe = (c: GridCell) =>
    `${c.count === 0 ? 'No' : c.count} ${c.count === 1 ? unit[0] : unit[1]} on ${formatDay(c.day)}`

  function move(to: Position) {
    const target = grid.weeks[to.week]?.[to.day]
    if (!target) return
    setFocus(to)
    setShown(target)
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

  return (
    <div className="flex flex-col gap-2">
      <div ref={scroller} className="overflow-x-auto">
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
          onMouseLeave={() => setShown(null)}
        >
          <g aria-hidden className="fill-muted-foreground text-[10px]">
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
                    rx={2}
                    className={cn(
                      levelClasses[c.level],
                      'outline-none focus-visible:stroke-foreground focus-visible:stroke-2',
                    )}
                    onMouseEnter={() => setShown(c)}
                    onFocus={() => {
                      setFocus({ week: w, day: d })
                      setShown(c)
                    }}
                  >
                    <title>{describe(c)}</title>
                  </rect>
                )
              })}
            </g>
          ))}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {/* Repeats the hovered or focused day for sighted users; screen readers read the cell's own label. */}
        <span aria-hidden className="min-h-4">
          {shown ? describe(shown) : ''}
        </span>
        <span aria-hidden className="flex items-center gap-1">
          Less
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <svg key={level} width={cell} height={cell} aria-hidden>
              <rect width={cell} height={cell} rx={2} className={levelClasses[level]} />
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
