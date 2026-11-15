import { describe, expect, it } from 'vitest'

import {
  compareSemver,
  defaultReleaseTarget,
  latestRelease,
  nextPlanned,
  parseSemver,
  releaseTargets,
  sortVersionsDesc,
  suggestNextVersion,
} from './version.rules'
import { releaseVersionSchema, semverSchema, versionNotesSchema } from './version.schemas'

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

describe('release targets (D-21, BR-045)', () => {
  const withId = (name: string, status: 'planned' | 'released' = 'planned') => ({
    ...v(name, status),
    id: name,
  })
  const versions = [
    withId('1.0.0', 'released'),
    withId('1.1.0'),
    withId('1.2.0'),
    withId('1.10.0'),
    withId('0.9.0'),
  ]

  it('offers the other planned versions, lowest first', () => {
    expect(releaseTargets(versions, '1.1.0').map((x) => x.name)).toEqual([
      '0.9.0',
      '1.2.0',
      '1.10.0',
    ])
  })

  it('defaults to the next planned version above the released one', () => {
    expect(defaultReleaseTarget(versions, withId('1.1.0'))?.name).toBe('1.2.0')
    expect(defaultReleaseTarget(versions, withId('1.2.0'))?.name).toBe('1.10.0')
  })

  it('defaults to the backlog when no planned version comes after it', () => {
    expect(defaultReleaseTarget(versions, withId('1.10.0'))).toBeNull()
    expect(defaultReleaseTarget([withId('1.0.0')], withId('1.0.0'))).toBeNull()
  })
})

describe('release schemas', () => {
  const id = '0190a5c8-0000-7000-8000-000000000001'
  const other = '0190a5c8-0000-7000-8000-000000000002'

  it('accepts another version or the backlog as target', () => {
    expect(
      releaseVersionSchema.safeParse({ versionId: id, moveTo: other, notes: '' }).success,
    ).toBe(true)
    expect(releaseVersionSchema.safeParse({ versionId: id, moveTo: null, notes: '' }).success).toBe(
      true,
    )
  })

  it('refuses the released version itself as target', () => {
    expect(releaseVersionSchema.safeParse({ versionId: id, moveTo: id, notes: '' }).success).toBe(
      false,
    )
  })

  it('bounds the notes (D-48) and trims them', () => {
    expect(versionNotesSchema.parse('  hello  ')).toBe('hello')
    expect(versionNotesSchema.safeParse('x'.repeat(10_001)).success).toBe(false)
  })
})
