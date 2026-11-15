import { describe, expect, it } from 'vitest'

import { averageOf, fillVelocity, percentDone, velocityStart, velocityWeeks } from './stats.rules'

describe('velocity (BR-182)', () => {
  it('starts 11 weeks before this week, on a Monday', () => {
    expect(velocityStart('2026-11-15')).toBe('2026-08-24')
    expect(velocityStart('2026-11-16')).toBe('2026-08-31')
  })

  it('fills the weeks without completions with zeros, oldest first', () => {
    const weeks = fillVelocity('2026-11-15', [
      { week: '2026-11-09', count: 3 },
      { week: '2026-08-24', count: 1 },
    ])
    expect(weeks).toHaveLength(velocityWeeks)
    expect(weeks[0]).toEqual({ week: '2026-08-24', count: 1 })
    expect(weeks.at(-1)).toEqual({ week: '2026-11-09', count: 3 })
    expect(weeks.slice(1, -1).every((w) => w.count === 0)).toBe(true)
    expect(averageOf(weeks)).toBeCloseTo(4 / 12)
  })
})

describe('percentDone', () => {
  it('rounds down and handles empty versions', () => {
    expect(percentDone(0, 0)).toBe(0)
    expect(percentDone(1, 3)).toBe(33)
    expect(percentDone(249, 250)).toBe(99)
    expect(percentDone(4, 4)).toBe(100)
  })
})
