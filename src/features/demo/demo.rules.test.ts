import { describe, expect, it } from 'vitest'

import { describeTimeLeft, sandboxExpiresAt } from '#/features/demo/demo.rules'

describe('sandboxExpiresAt', () => {
  it('is 24 hours after the creation (D-03)', () => {
    expect(sandboxExpiresAt(new Date('2026-11-15T10:00:00Z')).toISOString()).toBe(
      '2026-11-16T10:00:00.000Z',
    )
  })
})

describe('describeTimeLeft', () => {
  const now = new Date('2026-11-15T10:00:00Z')
  const later = (ms: number) => new Date(now.getTime() + ms)

  it('rounds to hours above one hour', () => {
    expect(describeTimeLeft(later(23.6 * 3_600_000), now)).toBe('in about 24 hours')
    expect(describeTimeLeft(later(1.2 * 3_600_000), now)).toBe('in about 1 hour')
  })

  it('counts minutes under one hour', () => {
    expect(describeTimeLeft(later(59 * 60_000), now)).toBe('in 59 minutes')
    expect(describeTimeLeft(later(61_000), now)).toBe('in 1 minute')
  })

  it('says soon when the time is up (the hourly cron has not run yet)', () => {
    expect(describeTimeLeft(later(30_000), now)).toBe('soon')
    expect(describeTimeLeft(later(-3_600_000), now)).toBe('soon')
  })
})
