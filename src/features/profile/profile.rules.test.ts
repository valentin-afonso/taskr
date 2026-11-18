import { describe, expect, it } from 'vitest'

import {
  fillTypeCounts,
  filterFromValue,
  filterValue,
  groupByWorkspace,
  isKnownFilter,
  normalizeFilter,
} from './profile.rules'
import { profileFilterSchema, timeZoneSchema, updateTimeZoneSchema } from './profile.schemas'

const rows = [
  { key: 'API', name: 'Api', workspaceSlug: 'acme', workspaceName: 'Acme' },
  { key: 'WEB', name: 'Web', workspaceSlug: 'acme', workspaceName: 'Acme' },
  { key: 'TSK', name: 'Taskr', workspaceSlug: 'perso', workspaceName: 'Perso' },
]

describe('profile filters (BR-163)', () => {
  const workspaces = groupByWorkspace(rows)

  it('groups projects by workspace, keeping the order', () => {
    expect(workspaces).toEqual([
      {
        slug: 'acme',
        name: 'Acme',
        projects: [
          { key: 'API', name: 'Api' },
          { key: 'WEB', name: 'Web' },
        ],
      },
      { slug: 'perso', name: 'Perso', projects: [{ key: 'TSK', name: 'Taskr' }] },
    ])
  })

  it('ignores a project without its workspace', () => {
    expect(normalizeFilter({ project: 'API' })).toEqual({})
    expect(normalizeFilter({ workspace: 'acme', project: 'API' })).toEqual({
      workspace: 'acme',
      project: 'API',
    })
  })

  it('knows which filters the viewer can pick', () => {
    expect(isKnownFilter(workspaces, {})).toBe(true)
    expect(isKnownFilter(workspaces, { workspace: 'acme' })).toBe(true)
    expect(isKnownFilter(workspaces, { workspace: 'acme', project: 'TSK' })).toBe(false)
    expect(isKnownFilter(workspaces, { workspace: 'other' })).toBe(false)
  })

  it('round-trips through the <select> value', () => {
    for (const filter of [{}, { workspace: 'acme' }, { workspace: 'acme', project: 'WEB' }]) {
      expect(filterFromValue(filterValue(filter))).toEqual(filter)
    }
  })

  it('drops invalid URL values', () => {
    expect(profileFilterSchema.parse({ workspace: 'Not A Slug', project: 'x'.repeat(40) })).toEqual(
      {},
    )
  })
})

describe('time zone schema (D-23)', () => {
  it('accepts IANA names and refuses the rest', () => {
    expect(timeZoneSchema.safeParse('Europe/Paris').success).toBe(true)
    expect(timeZoneSchema.safeParse('Mars/Olympus').success).toBe(false)
    expect(updateTimeZoneSchema.parse({ timeZone: 'UTC' })).toEqual({
      timeZone: 'UTC',
      onlyIfUnset: false,
    })
  })
})

describe('fillTypeCounts (D-71)', () => {
  it('lists every type in the fixed order, with zeros for the missing ones', () => {
    expect(
      fillTypeCounts([
        { type: 'test', count: 2 },
        { type: 'feat', count: 5 },
      ]),
    ).toEqual([
      { type: 'feat', count: 5 },
      { type: 'fix', count: 0 },
      { type: 'perf', count: 0 },
      { type: 'chore', count: 0 },
      { type: 'style', count: 0 },
      { type: 'test', count: 2 },
    ])
  })
})
