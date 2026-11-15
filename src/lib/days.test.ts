import { describe, expect, it } from 'vitest'

import {
  addDays,
  addMonths,
  daysBetween,
  firstOfMonth,
  formatMediumDay,
  formatShortDay,
  isTimeZone,
  mondayOf,
  todayIn,
  weekdayOf,
} from './days'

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

describe('daysBetween, months', () => {
  it('counts days in both directions, across DST changes', () => {
    expect(daysBetween('2026-11-09', '2026-11-15')).toBe(6)
    expect(daysBetween('2026-11-15', '2026-11-09')).toBe(-6)
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31)
    expect(daysBetween('2028-02-01', '2028-03-01')).toBe(29)
  })

  it('moves by months from the first of the month', () => {
    expect(firstOfMonth('2026-11-15')).toBe('2026-11-01')
    expect(addMonths('2026-11-15', 1)).toBe('2026-12-01')
    expect(addMonths('2026-12-31', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01')
  })

  it('formats days in UTC', () => {
    expect(formatShortDay('2026-11-09')).toBe('Nov 9')
    expect(formatMediumDay('2027-01-01')).toBe('Jan 1, 2027')
  })
})
