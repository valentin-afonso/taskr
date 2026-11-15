import { describe, expect, it } from 'vitest'

import {
  activityLevels,
  activityOf,
  activityWindow,
  addDays,
  buildActivityGrid,
  gridWeeks,
  isTimeZone,
  mondayOf,
  todayIn,
  weekdayOf,
} from './activity.rules'

describe('day arithmetic', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30') // DST change in Europe: no shift
  })

  it('starts weeks on Monday', () => {
    expect(weekdayOf('2026-11-16')).toBe(0) // Monday
    expect(weekdayOf('2026-11-15')).toBe(6) // Sunday
    expect(mondayOf('2026-11-15')).toBe('2026-11-09')
    expect(mondayOf('2026-11-16')).toBe('2026-11-16')
  })
})

describe('todayIn (D-23)', () => {
  const now = new Date('2026-11-15T23:30:00Z')

  it('gives the calendar day of the time zone', () => {
    expect(todayIn('UTC', now)).toBe('2026-11-15')
    expect(todayIn('Europe/Paris', now)).toBe('2026-11-16')
    expect(todayIn('America/Los_Angeles', now)).toBe('2026-11-15')
    expect(todayIn('Pacific/Kiritimati', new Date('2026-11-15T10:30:00Z'))).toBe('2026-11-16')
  })

  it('recognizes time zones', () => {
    expect(isTimeZone('Europe/Paris')).toBe(true)
    expect(isTimeZone('UTC')).toBe(true)
    expect(isTimeZone('Mars/Olympus')).toBe(false)
    expect(isTimeZone('')).toBe(false)
  })
})

describe('activityWindow (O-14: rolling year)', () => {
  it('covers 53 weeks, from a Monday to today', () => {
    const window = activityWindow('2026-11-15')
    expect(window.end).toBe('2026-11-15')
    expect(weekdayOf(window.start)).toBe(0)
    expect(window.start).toBe(addDays('2026-11-09', -52 * 7))
    expect(addDays(window.start, gridWeeks * 7 - 1)).toBe('2026-11-15')
  })

  it('keeps at least 365 days when today is a Monday', () => {
    const window = activityWindow('2026-11-16')
    expect(addDays(window.start, 364) <= window.end).toBe(true)
  })
})

describe('activityLevels (P-19: quartiles)', () => {
  it('gives 0 to empty days and spreads active days over 4 levels', () => {
    const levelOf = activityLevels([1, 2, 3, 4, 0])
    expect([0, 1, 2, 3, 4].map(levelOf)).toEqual([0, 1, 2, 3, 4])
  })

  it('gives equal counts the same level', () => {
    const levelOf = activityLevels([2, 2, 2, 2])
    expect(levelOf(2)).toBe(4)
  })

  it('does not flatten the other days under one busy day', () => {
    const levelOf = activityLevels([1, 1, 2, 2, 3, 3, 50])
    expect(levelOf(3)).toBeGreaterThanOrEqual(3)
    expect(levelOf(50)).toBe(4)
    expect(levelOf(1)).toBe(2)
  })

  it('handles no activity at all', () => {
    expect(activityLevels([])(0)).toBe(0)
  })
})

describe('buildActivityGrid', () => {
  const window = activityWindow('2026-11-11') // a Wednesday
  const activity = activityOf(window, [
    { day: window.start, count: 2 },
    { day: '2026-11-10', count: 5 },
  ])
  const grid = buildActivityGrid(activity)

  it('lays out 53 weeks of 7 days, empty after today', () => {
    expect(grid.weeks).toHaveLength(gridWeeks)
    expect(grid.weeks.every((week) => week.length === 7)).toBe(true)
    const last = grid.weeks[gridWeeks - 1]
    expect(last.map((c) => c?.day ?? null)).toEqual([
      '2026-11-09',
      '2026-11-10',
      '2026-11-11',
      null,
      null,
      null,
      null,
    ])
  })

  it('places the counts on their days', () => {
    expect(grid.weeks[0][0]).toMatchObject({ day: window.start, count: 2 })
    expect(grid.weeks[gridWeeks - 1][1]).toMatchObject({ count: 5, level: 4 })
    expect(grid.weeks[10][3]).toMatchObject({ count: 0, level: 0 })
    expect(activity.total).toBe(7)
  })

  it('labels each month once, on the column of its first day', () => {
    const labels = grid.months.map((m) => m.label)
    expect(labels.filter((l) => l === 'Jan')).toHaveLength(1)
    expect(labels.at(-1)).toBe('Nov')
    const nov = grid.months.at(-1)
    expect(nov && grid.weeks[nov.week].some((c) => c?.day === '2026-11-01')).toBe(true)
  })
})
