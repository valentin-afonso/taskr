import { describe, expect, it } from 'vitest'

import { canCreateProject, canDeleteProject, suggestProjectKey } from './project.rules'
import { createProjectSchema, newProjectKeySchema } from './project.schemas'

describe('new project key (P-28 in Zod, D-51)', () => {
  it.each(['TSK', 'AB', 'WEB2', 'ABCDEF'])('accepts %s', (key) => {
    expect(newProjectKeySchema.safeParse(key).success).toBe(true)
  })

  it.each(['A', 'ABCDEFG', 'tsk', '2FA', 'T-K', ''])('refuses %j', (key) => {
    expect(newProjectKeySchema.safeParse(key).success).toBe(false)
  })

  it('bounds name and description', () => {
    const base = { key: 'TSK', name: 'Taskr', description: '' }
    expect(createProjectSchema.safeParse(base).success).toBe(true)
    expect(createProjectSchema.safeParse({ ...base, name: 'x' }).success).toBe(false)
    expect(createProjectSchema.safeParse({ ...base, description: 'x'.repeat(5001) }).success).toBe(
      false,
    )
  })
})

describe('suggestProjectKey', () => {
  it.each([
    ['Taskr', 'TAS'],
    ['My Cool App', 'MCA'],
    ['Équipe café', 'EC'],
    ['42 things', 'THI'],
    ['one two three four five six seven', 'OTTFFS'],
    ['x', ''],
    ['!!!', ''],
  ])('%j → %j', (name, key) => {
    expect(suggestProjectKey(name)).toBe(key)
  })
})

describe('project creation and deletion rights (D-37, D-50)', () => {
  it.each([
    ['owner', true],
    ['admin', true],
    ['member', false],
  ])('workspace %s → %s', (role, expected) => {
    expect(canCreateProject(role)).toBe(expected)
    expect(canDeleteProject(role)).toBe(expected)
  })
})
