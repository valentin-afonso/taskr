import { describe, expect, it } from 'vitest'

import { weekdayOf } from '#/lib/days'

import {
  datesChanges,
  describeDates,
  draggedDates,
  type GanttShape,
  ganttMilestones,
  ganttRange,
  ganttScale,
  ganttShape,
  ganttTicks,
  geometryOf,
  isOverdue,
  xOf,
} from './gantt.rules'

const today = '2026-11-15' // a Sunday
const both = { startDate: '2026-11-10', dueDate: '2026-11-12' }
const startOnly = { startDate: '2026-11-10', dueDate: null }
const dueOnly = { startDate: null, dueDate: '2026-11-12' }
const shapeOf = (dates: { startDate: string | null; dueDate: string | null }) =>
  ganttShape(dates) as GanttShape

describe('ganttShape (D-07, BR-142, D-60)', () => {
  it('draws a bar, an open one-day bar, a diamond, or nothing', () => {
    expect(ganttShape(both)).toEqual({
      kind: 'bar',
      start: '2026-11-10',
      end: '2026-11-12',
      open: false,
    })
    expect(ganttShape(startOnly)).toEqual({
      kind: 'bar',
      start: '2026-11-10',
      end: '2026-11-10',
      open: true,
    })
    expect(ganttShape(dueOnly)).toEqual({ kind: 'diamond', day: '2026-11-12' })
    expect(ganttShape({ startDate: null, dueDate: null })).toBeNull()
  })

  it('draws inverted dates (saved before P-28) the right way round', () => {
    expect(ganttShape({ startDate: '2026-11-12', dueDate: '2026-11-10' })).toMatchObject({
      start: '2026-11-10',
      end: '2026-11-12',
    })
  })
})

describe('ganttRange', () => {
  it('includes today, pads, and runs from a Monday to a Sunday at the week zoom', () => {
    const range = ganttRange([both], [], today, 'week')
    expect(weekdayOf(range.start)).toBe(0)
    expect(weekdayOf(range.end)).toBe(6)
    expect(range.start <= '2026-10-20').toBe(true) // 21 days before Nov 10
    expect(range.end >= '2026-12-06').toBe(true)
  })

  it('covers milestones and aligns on months at the month zoom', () => {
    const range = ganttRange([both], ['2027-06-30'], today, 'month')
    expect(range.start.endsWith('-01')).toBe(true)
    // At least a year from the padded start (Sep 9, 2026), to the end of that month.
    expect(range.end).toBe('2027-09-30')
  })

  it('keeps a minimum span with no task', () => {
    const range = ganttRange([], [], today, 'day')
    expect(range.start).toBe('2026-11-02')
    expect(range.end >= '2026-12-14').toBe(true)
  })

  it('stops at the reach around today', () => {
    const range = ganttRange(
      [{ startDate: '1990-01-01', dueDate: '2206-01-01' }],
      [],
      today,
      'week',
    )
    expect(range.start >= '2024-11-01').toBe(true)
    expect(range.end <= '2029-11-30').toBe(true)
  })
})

describe('geometry', () => {
  const scale = ganttScale({ start: '2026-11-09', end: '2026-11-22' }, 'day') // 14 days of 32 px

  it('measures the timeline and places days', () => {
    expect(scale.width).toBe(14 * 32)
    expect(xOf(scale, '2026-11-09')).toBe(0)
    expect(xOf(scale, '2026-11-10')).toBe(32)
  })

  it('covers the days of a bar, ends included', () => {
    expect(geometryOf(scale, shapeOf(both))).toEqual({
      left: 32,
      width: 96,
      cutStart: false,
      cutEnd: false,
    })
    expect(geometryOf(scale, shapeOf(dueOnly))).toMatchObject({ left: 96, width: 32 })
  })

  it('cuts what goes beyond the timeline', () => {
    const shape = shapeOf({ startDate: '2026-11-01', dueDate: '2027-01-01' })
    expect(geometryOf(scale, shape)).toEqual({
      left: 0,
      width: scale.width,
      cutStart: true,
      cutEnd: true,
    })
  })
})

describe('ganttTicks', () => {
  it('names months above days at the day zoom', () => {
    const scale = ganttScale({ start: '2026-11-23', end: '2026-12-06' }, 'day')
    const { major, minor } = ganttTicks(scale, 'day')
    expect(minor).toHaveLength(14)
    expect(minor[0]).toMatchObject({ label: '23', x: 0, width: 32 })
    expect(major.map((t) => t.label)).toEqual(['November 2026', 'December 2026'])
    expect(major[1].x).toBe(8 * 32)
    expect(major[1].width).toBe(scale.width - 8 * 32)
  })

  it('names weeks by their Monday, and years above months', () => {
    const week = ganttScale({ start: '2026-11-02', end: '2026-11-29' }, 'week')
    expect(ganttTicks(week, 'week').minor.map((t) => t.label)).toEqual([
      'Nov 2',
      'Nov 9',
      'Nov 16',
      'Nov 23',
    ])
    const month = ganttScale({ start: '2026-11-01', end: '2027-02-28' }, 'month')
    const ticks = ganttTicks(month, 'month')
    expect(ticks.minor.map((t) => t.label)).toEqual(['Nov', 'Dec', 'Jan', 'Feb'])
    expect(ticks.major.map((t) => t.label)).toEqual(['2026', '2027'])
    expect(ticks.major[1].x).toBe(61 * 4)
  })
})

describe('draggedDates (P-28 → D-60: start ≤ due)', () => {
  it('moves a bar, keeping its length', () => {
    expect(draggedDates(both, 'move', 3)).toEqual({
      startDate: '2026-11-13',
      dueDate: '2026-11-15',
    })
  })

  it('resizes without crossing the edges', () => {
    expect(draggedDates(both, 'start', -2)).toEqual({
      startDate: '2026-11-08',
      dueDate: '2026-11-12',
    })
    expect(draggedDates(both, 'start', 5).startDate).toBe('2026-11-12')
    expect(draggedDates(both, 'end', 4).dueDate).toBe('2026-11-16')
    expect(draggedDates(both, 'end', -9).dueDate).toBe('2026-11-10')
  })

  it('gives an open bar a due date when stretched to the right', () => {
    expect(draggedDates(startOnly, 'end', 2)).toEqual({
      startDate: '2026-11-10',
      dueDate: '2026-11-12',
    })
    expect(draggedDates(startOnly, 'end', -1)).toBe(startOnly)
    expect(draggedDates(startOnly, 'move', -1)).toEqual({
      startDate: '2026-11-09',
      dueDate: null,
    })
  })

  it('only moves a diamond', () => {
    expect(draggedDates(dueOnly, 'move', 1)).toEqual({ startDate: null, dueDate: '2026-11-13' })
    expect(draggedDates(dueOnly, 'end', 1)).toBe(dueOnly)
    expect(draggedDates(dueOnly, 'move', 0)).toBe(dueOnly)
  })
})

describe('datesChanges, describeDates, isOverdue', () => {
  it('sends only what changed', () => {
    expect(datesChanges(both, both)).toBeNull()
    expect(datesChanges(both, { ...both, dueDate: '2026-11-20' })).toEqual({
      dueDate: '2026-11-20',
    })
    expect(datesChanges(startOnly, draggedDates(startOnly, 'end', 1))).toEqual({
      dueDate: '2026-11-11',
    })
  })

  it('describes the dates', () => {
    expect(describeDates(both)).toBe('Nov 10 – Nov 12, 2026')
    expect(describeDates({ startDate: '2026-12-30', dueDate: '2027-01-02' })).toBe(
      'Dec 30, 2026 – Jan 2, 2027',
    )
    expect(describeDates(startOnly)).toBe('Starts Nov 10, 2026, no due date')
    expect(describeDates(dueOnly)).toBe('Due Nov 12, 2026')
  })

  it('flags unfinished tasks past their due date', () => {
    expect(isOverdue('2026-11-14', today, false)).toBe(true)
    expect(isOverdue('2026-11-15', today, false)).toBe(false)
    expect(isOverdue('2026-11-14', today, true)).toBe(false)
    expect(isOverdue(null, today, false)).toBe(false)
  })
})

describe('ganttMilestones (D-07, P-27 → D-60)', () => {
  it('places released versions at their release day and planned ones at their target date', () => {
    const milestones = ganttMilestones([
      { id: 'a', name: '1.1.0', status: 'planned', targetDate: '2026-12-01', releasedDay: null },
      {
        id: 'b',
        name: '1.0.0',
        status: 'released',
        targetDate: '2026-10-01',
        releasedDay: '2026-10-05',
      },
      { id: 'c', name: '2.0.0', status: 'planned', targetDate: null, releasedDay: null },
    ])
    expect(milestones).toEqual([
      { id: 'b', name: '1.0.0', day: '2026-10-05', released: true },
      { id: 'a', name: '1.1.0', day: '2026-12-01', released: false },
    ])
  })
})
