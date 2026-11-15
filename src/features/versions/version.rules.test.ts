import { describe, expect, it } from 'vitest'

import {
  compareSemver,
  latestRelease,
  nextPlanned,
  parseSemver,
  sortVersionsDesc,
  suggestNextVersion,
} from './version.rules'
import { semverSchema } from './version.schemas'

const v = (name: string, status: 'planned' | 'released' = 'planned') => ({
  ...(parseSemver(name) as NonNullable<ReturnType<typeof parseSemver>>),
  name,
  status,
})

describe('parseSemver (D-14, D-46)', () => {
  it.each([
    ['1.2.3', { major: 1, minor: 2, patch: 3 }],
    ['0.0.0', { major: 0, minor: 0, patch: 0 }],
    [' 10.20.30 ', { major: 10, minor: 20, patch: 30 }],
  ])('parses %s', (input, expected) => {
    expect(parseSemver(input)).toEqual(expected)
  })

  it.each(['1.2', '1.2.3.4', 'v1.2.3', '01.2.3', '1.2.3-beta.1', '1.2.x', '', '1234567890.0.0'])(
    'refuses %j (no pre-release, no leading zero, fits an integer)',
    (input) => {
      expect(parseSemver(input)).toBeNull()
      expect(semverSchema.safeParse(input).success).toBe(false)
    },
  )

  it('semverSchema returns the numbers', () => {
    expect(semverSchema.parse('2.0.1')).toEqual({ major: 2, minor: 0, patch: 1 })
  })
})

describe('sort and pick', () => {
  const versions = [v('1.9.0', 'released'), v('1.10.0', 'released'), v('2.0.0'), v('1.11.0')]

  it('sorts numerically, not lexically (D-14)', () => {
    expect(sortVersionsDesc(versions).map((x) => x.name)).toEqual([
      '2.0.0',
      '1.11.0',
      '1.10.0',
      '1.9.0',
    ])
    expect(compareSemver(v('1.10.0'), v('1.9.0'))).toBeGreaterThan(0)
  })

  it('latest release = highest released (O-11 / D-50)', () => {
    expect(latestRelease(versions)?.name).toBe('1.10.0')
    expect(latestRelease([v('1.0.0')])).toBeNull()
  })

  it('next planned = lowest planned (D-28)', () => {
    expect(nextPlanned(versions)?.name).toBe('1.11.0')
    expect(nextPlanned([v('1.0.0', 'released')])).toBeNull()
  })

  it('suggests the next minor after the highest version', () => {
    expect(suggestNextVersion([])).toBe('0.1.0')
    expect(suggestNextVersion(versions)).toBe('2.1.0')
  })
})
