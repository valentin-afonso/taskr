import { describe, expect, it } from 'vitest'

import { addDays, weekdayOf } from '#/lib/days'

import {
  activityLevels,
  activityOf,
  activityWindow,
  buildActivityGrid,
  fillTrend,
  gridWeeks,
  rankContributors,
  streaksOf,
  trendStart,
  trendWeeks,
} from './activity.rules'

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

describe('fillTrend (project cards, 2026-11-17)', () => {
  it('covers 12 rolling weeks of 7 days, ending today', () => {
    expect(trendStart('2026-11-18')).toBe('2026-08-27')
    expect(addDays(trendStart('2026-11-18'), trendWeeks * 7 - 1)).toBe('2026-11-18')
  })

  it('gives one count per week, oldest first, zeros for the missing weeks', () => {
    const trend = fillTrend([
      { weeksAgo: trendWeeks - 1, count: 3 },
      { weeksAgo: 0, count: 5 },
    ])
    expect(trend).toHaveLength(trendWeeks)
    expect(trend[0]).toBe(3)
    expect(trend[trendWeeks - 1]).toBe(5)
    expect(trend.slice(1, -1).every((c) => c === 0)).toBe(true)
  })
})

describe('rankContributors (D-69)', () => {
  const today = '2026-11-17'
  const people = ['ada', 'bob', 'cyd', 'dan', 'eve'].map((name) => ({ userId: name, name }))
  const done = (userId: string, day: string, count = 1) => ({ userId, day, count })

  it('ranks by tasks done, then tasks touched, then name, and keeps the top 3', () => {
    const result = rankContributors({
      people,
      completions: [
        done('bob', today, 2),
        done('ada', '2026-11-10'),
        done('ada', '2026-11-12'),
        done('cyd', today),
        done('dan', today),
        done('eve', today),
      ],
      touched: [
        { userId: 'cyd', count: 5 },
        { userId: 'dan', count: 5 },
        { userId: 'eve', count: 1 },
      ],
      today,
      viewerId: 'bob',
    })
    expect(result.top.map((c) => [c.userId, c.rank, c.done])).toEqual([
      ['ada', 1, 2],
      ['bob', 2, 2],
      ['cyd', 3, 1],
    ])
    // Bob is in the top: no "You" line.
    expect(result.you).toBeNull()
  })

  it('gives the viewer their own line when below the top', () => {
    const result = rankContributors({
      people,
      completions: ['ada', 'bob', 'cyd', 'dan'].map((u) => done(u, today)),
      touched: [],
      today,
      viewerId: 'dan',
    })
    expect(result.you).toMatchObject({ userId: 'dan', rank: 4, done: 1 })
  })

  it('ignores people without a completion, those without access and days outside the window', () => {
    const result = rankContributors({
      people: [{ userId: 'ada', name: 'ada' }],
      completions: [done('ada', '2026-10-18'), done('ada', '2026-10-19'), done('gone', today, 9)],
      touched: [{ userId: 'gone', count: 9 }],
      today,
      viewerId: 'ada',
    })
    // 2026-10-19 is the first day of the 30 (today included); 2026-10-18 is outside.
    expect(result.top).toHaveLength(1)
    expect(result.top[0].days).toHaveLength(30)
    expect(result.top[0].days[0]).toBe(1)
    expect(result.top[0].done).toBe(1)

    expect(
      rankContributors({ people, completions: [], touched: [], today, viewerId: 'ada' }),
    ).toEqual({ top: [], you: null })
  })
})

describe('streaksOf (D-71)', () => {
  const today = '2026-11-18'
  const on = (...offsets: number[]) => offsets.map((o) => ({ day: addDays(today, o), count: 1 }))

  it('counts the run ending today', () => {
    expect(streaksOf(on(0, -1, -2, -4), today)).toEqual({ current: 3, longest: 3 })
  })

  it('keeps the run ending yesterday while today has no completion yet', () => {
    expect(streaksOf(on(-1, -2), today)).toEqual({ current: 2, longest: 2 })
  })

  it('is broken by a day without completion before yesterday', () => {
    expect(streaksOf(on(-2, -3, -10, -11, -12, -13), today)).toEqual({ current: 0, longest: 4 })
  })

  it('ignores days with a zero count and handles no activity', () => {
    expect(streaksOf([{ day: today, count: 0 }], today)).toEqual({ current: 0, longest: 0 })
    expect(streaksOf([], today)).toEqual({ current: 0, longest: 0 })
  })

  it('does not depend on the order of the days', () => {
    expect(streaksOf(on(-5, 0, -1, -6, -7), today)).toEqual({ current: 2, longest: 3 })
  })

  it('counts runs across a month and a year boundary', () => {
    const days = ['2025-12-30', '2025-12-31', '2026-01-01'].map((day) => ({ day, count: 2 }))
    expect(streaksOf(days, '2026-01-01')).toEqual({ current: 3, longest: 3 })
  })
})
