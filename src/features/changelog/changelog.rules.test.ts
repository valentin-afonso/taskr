import { describe, expect, it } from 'vitest'

import type { TaskType } from '#/features/tasks/task.rules'
import { parseSemver } from '#/features/versions/version.rules'

import {
  buildChangelog,
  changelogTypes,
  isChangelogType,
  publicChangelogPath,
} from './changelog.rules'

const v = (name: string, status: 'planned' | 'released' = 'released') => ({
  ...(parseSemver(name) as NonNullable<ReturnType<typeof parseSemver>>),
  id: `id-${name}`,
  name,
  status,
})
const t = (number: number, version: string | null, type: TaskType) => ({
  number,
  title: `task ${number}`,
  type,
  versionId: version ? `id-${version}` : null,
})

describe('changelog types (D-13, BR-122)', () => {
  it('shows feat, fix and perf only', () => {
    expect(changelogTypes).toEqual(['feat', 'fix', 'perf'])
    expect(isChangelogType('feat')).toBe(true)
    expect(isChangelogType('chore')).toBe(false)
    expect(isChangelogType('test')).toBe(false)
  })
})

describe('buildChangelog', () => {
  const versions = [v('1.9.0'), v('1.10.0'), v('2.0.0', 'planned'), v('1.11.0', 'planned')]

  it('lists released versions highest first, numerically (D-14, BR-123)', () => {
    const { released } = buildChangelog(versions, [])
    expect(released.map((e) => e.version.name)).toEqual(['1.10.0', '1.9.0'])
  })

  it('lists upcoming versions lowest first, the next release on top', () => {
    const { upcoming } = buildChangelog(versions, [])
    expect(upcoming.map((e) => e.version.name)).toEqual(['1.11.0', '2.0.0'])
  })

  it('groups the tasks of each version under Features, Bug fixes, Performance, by number', () => {
    const { released } = buildChangelog(versions, [
      t(5, '1.10.0', 'fix'),
      t(3, '1.10.0', 'feat'),
      t(1, '1.10.0', 'feat'),
      t(2, '1.10.0', 'perf'),
      t(4, '1.9.0', 'fix'),
    ])
    const [latest, previous] = released
    expect(latest.sections.map((s) => [s.title, s.tasks.map((x) => x.number)])).toEqual([
      ['Features', [1, 3]],
      ['Bug fixes', [5]],
      ['Performance', [2]],
    ])
    expect(previous.sections.map((s) => s.title)).toEqual(['Bug fixes'])
  })

  it('drops hidden types, backlog tasks and tasks of unknown versions; keeps empty versions', () => {
    const { released } = buildChangelog(versions, [
      t(1, '1.10.0', 'chore'),
      t(2, '1.10.0', 'style'),
      t(3, '1.10.0', 'test'),
      t(4, null, 'feat'),
      t(5, '9.9.9', 'feat'),
    ])
    expect(released.map((e) => [e.version.name, e.sections.length])).toEqual([
      ['1.10.0', 0],
      ['1.9.0', 0],
    ])
  })
})

describe('publicChangelogPath (C-06 → D-56)', () => {
  it('builds /changelog/$workspace/$project', () => {
    expect(publicChangelogPath('acme', 'TSK')).toBe('/changelog/acme/TSK')
  })
})
