// Gantt view (F-17, P-05 → D-60): pure functions shared by the server (limits) and the client (layout, dragging).
// Days are YYYY-MM-DD (see #/lib/days): a bar runs from the start of its first day to the end of its last day.
import {
  addDays,
  addMonths,
  type Day,
  daysBetween,
  firstOfMonth,
  formatMediumDay,
  formatMonth,
  formatMonthYear,
  formatShortDay,
  maxDay,
  minDay,
  mondayOf,
} from '#/lib/days'

// D-60: three zoom levels, in the URL (?zoom=), the week when absent.
export const ganttZooms = ['day', 'week', 'month'] as const
export type GanttZoom = (typeof ganttZooms)[number]
export const defaultGanttZoom: GanttZoom = 'week'

// Width of one day, in pixels.
export const ganttDayWidths: Record<GanttZoom, number> = { day: 32, week: 12, month: 4 }

// The chart shows at most this many dated tasks (soonest first) and this many unscheduled ones (newest first),
// and says when there are more.
export const ganttTaskLimit = 500
export const ganttUnscheduledLimit = 100

// How far the timeline reaches around today; dates beyond are drawn cut at the edge. A typo such as 2206 for 2026
// would otherwise make the chart thousands of screens wide.
export const ganttReach = { before: 2 * 366, after: 3 * 366 }

// Empty space around the tasks, and the shortest timeline, in days.
const padding: Record<GanttZoom, number> = { day: 7, week: 21, month: 62 }
const minimumSpan: Record<GanttZoom, number> = { day: 42, week: 120, month: 365 }

export type GanttDates = { startDate: Day | null; dueDate: Day | null }

// How a task is drawn (D-07, BR-141, BR-142, D-60):
// - start and due: a bar from start to due;
// - start only: a one-day bar, "open" (it has no end yet; stretching it sets the due date);
// - due only: a diamond on the due date;
// - neither: not on the timeline, listed under "Unscheduled".
export type GanttShape =
  | { kind: 'bar'; start: Day; end: Day; open: boolean }
  | { kind: 'diamond'; day: Day }

export function ganttShape(dates: GanttDates): GanttShape | null {
  const { startDate, dueDate } = dates
  if (startDate && dueDate) {
    // start ≤ due is enforced (P-28 → D-60); older inverted data is still drawn the right way round.
    return {
      kind: 'bar',
      start: minDay(startDate, dueDate),
      end: maxDay(startDate, dueDate),
      open: false,
    }
  }
  if (startDate) return { kind: 'bar', start: startDate, end: startDate, open: true }
  if (dueDate) return { kind: 'diamond', day: dueDate }
  return null
}

// Days a task occupies, for the range of the timeline.
function daysOf(dates: GanttDates): Day[] {
  return [dates.startDate, dates.dueDate].filter((d): d is Day => d !== null)
}

export type GanttRange = { start: Day; end: Day } // end included

// Timeline: every task and milestone with some room around, today always included, aligned on weeks (day and week
// zooms, from a Monday) or months, within the reach around today.
export function ganttRange(dates: GanttDates[], milestones: Day[], today: Day, zoom: GanttZoom) {
  const lowest = addDays(today, -ganttReach.before)
  const highest = addDays(today, ganttReach.after)
  let start = today
  let end = today
  for (const day of [...dates.flatMap(daysOf), ...milestones]) {
    start = minDay(start, day)
    end = maxDay(end, day)
  }
  start = maxDay(lowest, addDays(start, -padding[zoom]))
  end = minDay(highest, maxDay(addDays(end, padding[zoom]), addDays(start, minimumSpan[zoom])))
  return zoom === 'month'
    ? { start: firstOfMonth(start), end: addDays(addMonths(end, 1), -1) }
    : { start: mondayOf(start), end: addDays(mondayOf(end), 6) }
}

export type GanttScale = {
  range: GanttRange
  dayWidth: number
  // Total width of the timeline.
  width: number
}

export function ganttScale(range: GanttRange, zoom: GanttZoom): GanttScale {
  const dayWidth = ganttDayWidths[zoom]
  return { range, dayWidth, width: (daysBetween(range.start, range.end) + 1) * dayWidth }
}

// Left edge of a day.
export function xOf(scale: GanttScale, day: Day): number {
  return daysBetween(scale.range.start, day) * scale.dayWidth
}

const clampDay = (range: GanttRange, day: Day) => minDay(range.end, maxDay(range.start, day))

export type GanttGeometry = {
  left: number
  width: number
  // The task goes on beyond the timeline on that side.
  cutStart: boolean
  cutEnd: boolean
}

// Where a shape stands: a bar covers its days; a diamond is one day wide, centered on its day.
export function geometryOf(scale: GanttScale, shape: GanttShape): GanttGeometry {
  const { range } = scale
  const [start, end] = shape.kind === 'bar' ? [shape.start, shape.end] : [shape.day, shape.day]
  const left = xOf(scale, clampDay(range, start))
  const right = xOf(scale, clampDay(range, end)) + scale.dayWidth
  return {
    left,
    width: Math.max(right - left, scale.dayWidth),
    cutStart: start < range.start,
    cutEnd: end > range.end,
  }
}

export type GanttTick = { day: Day; x: number; width: number; label: string }

// Header of the timeline: the major row names months (years at the month zoom), the minor row days, weeks (their
// Monday) or months. The first major tick names the period the timeline starts in.
export function ganttTicks(
  scale: GanttScale,
  zoom: GanttZoom,
): { major: GanttTick[]; minor: GanttTick[] } {
  const { range } = scale
  const minorDays: Day[] = []
  const minorStep = (day: Day) =>
    zoom === 'day' ? addDays(day, 1) : zoom === 'week' ? addDays(day, 7) : addMonths(day, 1)
  for (let day = range.start; day <= range.end; day = minorStep(day)) minorDays.push(day)

  const majorDays: Day[] = [range.start]
  const majorStep = (day: Day) => (zoom === 'month' ? addMonths(day, 12) : addMonths(day, 1))
  const firstMajor =
    zoom === 'month' ? `${range.start.slice(0, 4)}-01-01` : firstOfMonth(range.start)
  for (let day = majorStep(firstMajor); day <= range.end; day = majorStep(day)) majorDays.push(day)

  const ticks = (days: Day[], label: (day: Day) => string) =>
    days.map((day, i) => {
      const x = xOf(scale, day)
      const next = i + 1 < days.length ? xOf(scale, days[i + 1]) : scale.width
      return { day, x, width: next - x, label: label(day) }
    })

  return {
    major: ticks(majorDays, zoom === 'month' ? (day) => day.slice(0, 4) : formatMonthYear),
    minor: ticks(
      minorDays,
      zoom === 'day'
        ? (day) => String(Number(day.slice(8)))
        : zoom === 'week'
          ? formatShortDay
          : formatMonth,
    ),
  }
}

// What a drag changes: the whole task, its start (left edge) or its end (right edge).
export type GanttDragMode = 'move' | 'start' | 'end'

// Dates after dragging by `delta` days. A diamond only moves. The edges never cross: start ≤ due (P-28 → D-60).
// Stretching an open bar (start only) to the right gives it a due date.
export function draggedDates(dates: GanttDates, mode: GanttDragMode, delta: number): GanttDates {
  const shape = ganttShape(dates)
  if (!shape || delta === 0) return dates
  if (shape.kind === 'diamond') {
    return mode === 'move' ? { startDate: null, dueDate: addDays(shape.day, delta) } : dates
  }
  if (shape.open) {
    if (mode === 'end') {
      return delta > 0 ? { startDate: shape.start, dueDate: addDays(shape.start, delta) } : dates
    }
    return { startDate: addDays(shape.start, delta), dueDate: null }
  }
  switch (mode) {
    case 'move':
      return { startDate: addDays(shape.start, delta), dueDate: addDays(shape.end, delta) }
    case 'start':
      return { startDate: minDay(addDays(shape.start, delta), shape.end), dueDate: shape.end }
    case 'end':
      return { startDate: shape.start, dueDate: maxDay(addDays(shape.end, delta), shape.start) }
  }
}

// The fields to send to updateTask, or null when nothing changed.
export function datesChanges(before: GanttDates, after: GanttDates): Partial<GanttDates> | null {
  const changes: Partial<GanttDates> = {}
  if (after.startDate !== before.startDate) changes.startDate = after.startDate
  if (after.dueDate !== before.dueDate) changes.dueDate = after.dueDate
  return Object.keys(changes).length > 0 ? changes : null
}

// "Nov 3 – Nov 10, 2026", "Starts Nov 3, 2026, no due date", "Due Nov 10, 2026": bar labels and announcements.
export function describeDates(dates: GanttDates): string {
  const shape = ganttShape(dates)
  if (!shape) return 'No dates'
  if (shape.kind === 'diamond') return `Due ${formatMediumDay(shape.day)}`
  if (shape.open) return `Starts ${formatMediumDay(shape.start)}, no due date`
  if (shape.start === shape.end) return formatMediumDay(shape.start)
  const sameYear = shape.start.slice(0, 4) === shape.end.slice(0, 4)
  return `${sameYear ? formatShortDay(shape.start) : formatMediumDay(shape.start)} – ${formatMediumDay(shape.end)}`
}

// A task not done whose due date has passed (same rule as the overview, BR-182).
export function isOverdue(dueDate: Day | null, today: Day, done: boolean): boolean {
  return !done && dueDate !== null && dueDate < today
}

export type GanttMilestone = { id: string; name: string; day: Day; released: boolean }

// Versions on the timeline (D-07): a released version at its release day, a planned one at its target date
// (P-27 → D-60); a planned version without a target date has no milestone.
export function ganttMilestones(
  versions: {
    id: string
    name: string
    status: 'planned' | 'released'
    targetDate: Day | null
    releasedDay: Day | null
  }[],
): GanttMilestone[] {
  return versions
    .flatMap((v) => {
      const day = v.status === 'released' ? v.releasedDay : v.targetDate
      return day ? [{ id: v.id, name: v.name, day, released: v.status === 'released' }] : []
    })
    .sort((a, b) => (a.day === b.day ? a.name.localeCompare(b.name) : a.day < b.day ? -1 : 1))
}
