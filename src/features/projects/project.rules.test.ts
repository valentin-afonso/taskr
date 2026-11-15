import { describe, expect, it } from 'vitest'

import {
  assertCan,
  can,
  canDelete,
  effectiveProjectRole,
  ForbiddenError,
  type ProjectAction,
  type ProjectRole,
  projectActions,
} from './project.rules'

// The matrix of docs/specs/functional-spec.md §12, written out independently of the implementation.
// Columns: non-member, project member, project admin (or workspace owner / admin).
const matrix: Record<ProjectAction, [boolean, boolean, boolean]> = {
  'project.view': [false, true, true],
  'task.create': [false, true, true],
  'task.update': [false, true, true],
  'task.delete.own': [false, true, true],
  'task.delete.any': [false, false, true],
  'comment.create': [false, true, true],
  'comment.delete.own': [false, true, true],
  'comment.delete.any': [false, false, true],
  'version.manage': [false, false, true],
  'tag.manage': [false, false, true],
  'status.manage': [false, false, true],
  'member.manage': [false, false, true],
  'project.settings': [false, false, true],
}

const roles: (ProjectRole | null)[] = [null, 'member', 'admin']

describe('can (rights matrix, D-17)', () => {
  it('covers every action', () => {
    expect(Object.keys(matrix).sort()).toEqual([...projectActions].sort())
  })

  for (const action of projectActions) {
    roles.forEach((role, i) => {
      const expected = matrix[action][i]
      it(`${role ?? 'non-member'} ${expected ? 'can' : 'cannot'} ${action}`, () => {
        expect(can(role, action)).toBe(expected)
      })
    })
  }
})

describe('effectiveProjectRole (D-09)', () => {
  it.each([
    ['owner', null, 'admin'],
    ['owner', 'member', 'admin'],
    ['admin', null, 'admin'],
    ['admin', 'member', 'admin'],
    ['member', 'admin', 'admin'],
    ['member', 'member', 'member'],
    ['member', null, null],
    ['unknown-role', null, null],
  ] as const)('workspace %s + project %s → %s', (workspaceRole, projectRole, expected) => {
    expect(effectiveProjectRole(workspaceRole, projectRole)).toBe(expected)
  })
})

describe('canDelete', () => {
  it('lets a member delete only their own tasks and comments', () => {
    expect(canDelete('member', 'task', true)).toBe(true)
    expect(canDelete('member', 'task', false)).toBe(false)
    expect(canDelete('member', 'comment', true)).toBe(true)
    expect(canDelete('member', 'comment', false)).toBe(false)
  })

  it('lets an admin delete anything', () => {
    expect(canDelete('admin', 'task', false)).toBe(true)
    expect(canDelete('admin', 'comment', false)).toBe(true)
  })

  it('refuses everything without access', () => {
    expect(canDelete(null, 'task', true)).toBe(false)
    expect(canDelete(null, 'comment', true)).toBe(false)
  })
})

describe('assertCan', () => {
  it('passes when allowed', () => {
    expect(() => assertCan('member', 'task.create')).not.toThrow()
  })

  it('throws ForbiddenError when refused', () => {
    expect(() => assertCan('member', 'version.manage')).toThrow(ForbiddenError)
    expect(() => assertCan(null, 'project.view')).toThrow(ForbiddenError)
  })
})
