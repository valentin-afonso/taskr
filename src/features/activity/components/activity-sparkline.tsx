import { type MouseEvent, useRef, useState } from 'react'

import { trendWeeks } from '#/features/activity/activity.rules'
import { cn } from '#/lib/utils'

// Height of the viewBox; its width is the number of gaps between weeks. The SVG stretches to its box
// (preserveAspectRatio="none") and the stroke keeps its width (non-scaling-stroke).
const height = 24

// Activity trend of a project card (2026-11-17): one point per rolling week, oldest first, no axis. The line is grey
// and turns black when the card (a `group`) is hovered; the dot marks the last 7 days. On hover, a label says what
// the line counts, above the line where the mouse is. For screen readers it is an image whose label gives the figures
// (the card, a link, is the focusable part). Also the completions per day of a top contributor (D-69): `label` and
// `hoverLabel` then say what the points are.
export function ActivitySparkline({
  weeks,
  label,
  hoverLabel = `Activity, last ${trendWeeks} weeks`,
  className,
}: {
  weeks: number[]
  label?: string
  hoverLabel?: string
  className?: string
}) {
  // Where the mouse is along the line (x, from 0 = left to 1 = right) and the height of the label's bottom edge
  // (top, from 0 = top to 1 = bottom of the chart); null when the mouse is not over the line.
  const [hover, setHover] = useState<{ x: number; top: number } | null>(null)
  const chartRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  const max = Math.max(0, ...weeks)
  const last = weeks.length - 1
  const y = (count: number) => (max === 0 ? height : height - (count / max) * height)
  const points = weeks.map((count, i) => `${i},${y(count).toFixed(2)}`).join(' ')
  const thisWeek = weeks[last] ?? 0
  const average = weeks.length ? weeks.reduce((sum, c) => sum + c, 0) / weeks.length : 0

  // Height of the line (viewBox units) at a position between two weeks.
  function lineY(pos: number) {
    const i = Math.max(0, Math.min(last - 1, Math.floor(pos)))
    const from = y(weeks[i] ?? 0)
    const to = y(weeks[i + 1] ?? weeks[i] ?? 0)
    return from + (to - from) * (pos - i)
  }

  // Highest point of the line (smallest y) between two positions: the label sits on it, so it never hides the line.
  function highestY(from: number, to: number) {
    let top = Math.min(lineY(from), lineY(to))
    for (let i = Math.ceil(from); i <= Math.floor(to); i += 1) top = Math.min(top, y(weeks[i] ?? 0))
    return top
  }

  function track(event: MouseEvent<HTMLDivElement>) {
    const box = chartRef.current?.getBoundingClientRect()
    if (!box || box.width === 0) return
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
    // The label's width (0 before it first shows: the next move measures it) and its left edge (see below).
    const labelWidth = Math.min(labelRef.current?.offsetWidth ?? 0, box.width)
    const left = x * (box.width - labelWidth)
    const pos = (px: number) => (px / box.width) * Math.max(1, last)
    setHover({ x, top: highestY(pos(left), pos(left + labelWidth)) / height })
  }

  return (
    <div
      role="img"
      aria-label={
        label ??
        (max === 0
          ? `No activity over the last ${trendWeeks} weeks.`
          : `Activity: ${thisWeek} ${thisWeek === 1 ? 'task' : 'tasks'} touched in the last 7 days, ${average.toFixed(1)} per week on average over the last ${trendWeeks} weeks.`)
      }
      className={cn('relative h-8 p-0.75', className)}
      onMouseMove={track}
      onMouseLeave={() => setHover(null)}
    >
      <div ref={chartRef} className="relative h-full" aria-hidden>
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${Math.max(1, last)} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <polyline
            points={points}
            fill="none"
            vectorEffect="non-scaling-stroke"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn(
              'transition-colors',
              max === 0 ? 'stroke-chart-4' : 'stroke-chart-3 group-hover:stroke-foreground',
            )}
          />
        </svg>
        {max > 0 ? (
          <span
            className="absolute left-full size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
            style={{ top: `${(y(thisWeek) / height) * 100}%` }}
          />
        ) : null}
        {hover !== null ? (
          // Same look as the app's tooltips, 4px above the line. Shifted by the same share of its own width, so
          // that it stays above the line at both ends: left-aligned on the left edge, centred in the middle,
          // right-aligned on the right edge.
          <span
            ref={labelRef}
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-sm bg-foreground px-2 py-1 text-[9px] text-background"
            style={{
              left: `${hover.x * 100}%`,
              top: `${hover.top * 100}%`,
              transform: `translate(-${hover.x * 100}%, calc(-100% - 4px))`,
            }}
          >
            {hoverLabel}
          </span>
        ) : null}
      </div>
    </div>
  )
}
