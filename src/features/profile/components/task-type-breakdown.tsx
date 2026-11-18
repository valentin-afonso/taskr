import { useState } from 'react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components/ui/card'
import type { TypeCount } from '#/features/profile/profile.rules'
import { taskTypeIcons } from '#/features/tasks/components/task-badges'
import { type TaskType, taskTypeLabels } from '#/features/tasks/task.rules'
import { cn } from '#/lib/utils'

// viewBox of the radar: the labels sit around the hexagon, so the box is wider than the chart.
const width = 300
const height = 250
const cx = width / 2
const cy = height / 2
const radius = 78
const labelRadius = radius + 12
const rings = [0.25, 0.5, 0.75, 1]

// Axis i, from the top, clockwise: x and y for a share of the radius.
function at(i: number, count: number, share: number) {
  const angle = (2 * Math.PI * i) / count - Math.PI / 2
  return { x: cx + Math.cos(angle) * radius * share, y: cy + Math.sin(angle) * radius * share }
}

const pointsOf = (shares: number[]) =>
  shares
    .map((share, i) => {
      const p = at(i, shares.length, share)
      return `${p.x.toFixed(2)},${p.y.toFixed(2)}`
    })
    .join(' ')

// Completed tasks by type (D-71): a monochrome radar, one axis per type in the fixed order, with the glyph, the type
// and its count at the end of each axis; and the list of types by count, which is also what screen readers read (the
// radar is hidden from them). Hovering an axis or a row highlights both.
export function TaskTypeBreakdown({ types }: { types: TypeCount[] }) {
  const [active, setActive] = useState<TaskType | null>(null)
  const total = types.reduce((sum, t) => sum + t.count, 0)
  const max = Math.max(0, ...types.map((t) => t.count))
  const shares = types.map((t) => (max === 0 ? 0 : t.count / max))
  // Most completed first; ties keep the fixed order.
  const ranked = [...types].sort((a, b) => b.count - a.count)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Completed by type</CardTitle>
        <CardDescription>Current type of the tasks completed in the last year.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
        <div
          aria-hidden
          className="relative w-full max-w-[300px] shrink-0"
          style={{ aspectRatio: `${width} / ${height}` }}
          onMouseLeave={() => setActive(null)}
        >
          <svg
            aria-hidden
            viewBox={`0 0 ${width} ${height}`}
            className="absolute inset-0 size-full"
          >
            {rings.map((share) => (
              <polygon
                key={share}
                points={pointsOf(types.map(() => share))}
                className="fill-none stroke-border"
              />
            ))}
            {types.map((t, i) => {
              const end = at(i, types.length, 1)
              return (
                <line
                  key={t.type}
                  x1={cx}
                  y1={cy}
                  x2={end.x}
                  y2={end.y}
                  className={active === t.type ? 'stroke-foreground' : 'stroke-border'}
                />
              )
            })}
            {total > 0 ? (
              <>
                <polygon
                  points={pointsOf(shares)}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  className="fill-foreground/10 stroke-foreground"
                />
                {types.map((t, i) => {
                  const p = at(i, types.length, shares[i])
                  return (
                    <g key={t.type} aria-hidden onMouseEnter={() => setActive(t.type)}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={active === t.type ? 5 : 4}
                        strokeWidth={2}
                        className="fill-foreground stroke-card"
                      />
                      {/* Hit target larger than the mark. */}
                      <circle cx={p.x} cy={p.y} r={12} className="fill-transparent" />
                    </g>
                  )
                })}
              </>
            ) : null}
          </svg>
          {types.map((t, i) => (
            <AxisLabel
              key={t.type}
              type={t.type}
              count={t.count}
              index={i}
              axes={types.length}
              active={active === t.type}
              onHover={() => setActive(t.type)}
            />
          ))}
          {total === 0 ? (
            <p className="absolute inset-0 flex items-center justify-center text-center text-xs text-muted-foreground">
              No completed tasks yet
            </p>
          ) : null}
        </div>

        <ul
          aria-label="Completed tasks by type"
          className="flex w-full max-w-64 flex-col gap-0.5 text-sm"
          onMouseLeave={() => setActive(null)}
        >
          {ranked.map((t) => {
            const Icon = taskTypeIcons[t.type]
            return (
              <li
                key={t.type}
                onMouseEnter={() => setActive(t.type)}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1',
                  active === t.type && 'bg-muted',
                )}
              >
                <Icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">
                  {taskTypeLabels[t.type]}{' '}
                  <span className="font-mono text-xs text-muted-foreground">{t.type}</span>
                </span>
                <span className="font-medium tabular-nums">{t.count}</span>
                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                  {total > 0 ? `${Math.round((t.count / total) * 100)}%` : ''}
                </span>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

// At the end of an axis, pushed away from the chart: above the top axis, below the bottom one, beside the others.
function AxisLabel({
  type,
  count,
  index,
  axes,
  active,
  onHover,
}: {
  type: TaskType
  count: number
  index: number
  axes: number
  active: boolean
  onHover: () => void
}) {
  const Icon = taskTypeIcons[type]
  const angle = (2 * Math.PI * index) / axes - Math.PI / 2
  const x = cx + Math.cos(angle) * labelRadius
  const y = cy + Math.sin(angle) * labelRadius
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const vertical = Math.abs(cos) < 0.1
  const transform = vertical
    ? `translate(-50%, ${sin < 0 ? '-100%' : '0'})`
    : `translate(${cos > 0 ? '0' : '-100%'}, -50%)`

  return (
    <div
      aria-hidden
      onMouseEnter={onHover}
      className={cn(
        'absolute flex flex-col text-xs leading-tight',
        vertical ? 'items-center' : cos > 0 ? 'items-start' : 'items-end',
        active ? 'text-foreground' : 'text-muted-foreground',
      )}
      style={{ left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%`, transform }}
    >
      <span className="flex items-center gap-1 font-mono">
        <Icon className="size-3 shrink-0" />
        {type}
      </span>
      <span className="font-semibold text-foreground tabular-nums">{count}</span>
    </div>
  )
}
