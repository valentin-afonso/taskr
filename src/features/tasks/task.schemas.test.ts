import { describe, expect, it } from 'vitest'

import {
  addCommentSchema,
  createTaskSchema,
  filtersOf,
  taskSearchSchema,
  updateTaskSchema,
} from './task.schemas'

const uuid = '0190c2b4-6a8e-7c3d-9f00-123456789abc'

describe('createTaskSchema (D-48)', () => {
  it('fills the optional fields', () => {
    expect(
      createTaskSchema.parse({
        title: '  Login page ',
        type: 'feat',
        statusId: uuid,
        versionId: null,
        assigneeId: null,
      }),
    ).toEqual({
      title: 'Login page',
      description: '',
      type: 'feat',
      statusId: uuid,
      versionId: null,
      assigneeId: null,
      tagIds: [],
      startDate: null,
      dueDate: null,
    })
  })

  it('bounds the lengths and checks the type and dates', () => {
    const base = { type: 'feat', statusId: uuid, versionId: null, assigneeId: null }
    expect(createTaskSchema.safeParse({ ...base, title: '' }).success).toBe(false)
    expect(createTaskSchema.safeParse({ ...base, title: 'x'.repeat(201) }).success).toBe(false)
    expect(
      createTaskSchema.safeParse({ ...base, title: 'ok', description: 'x'.repeat(20_001) }).success,
    ).toBe(false)
    expect(createTaskSchema.safeParse({ ...base, title: 'ok', type: 'docs' }).success).toBe(false)
    expect(
      createTaskSchema.safeParse({ ...base, title: 'ok', dueDate: '2026-13-01' }).success,
    ).toBe(false)
  })
})

describe('updateTaskSchema', () => {
  it('needs at least one change', () => {
    expect(updateTaskSchema.safeParse({ taskId: uuid, changes: {} }).success).toBe(false)
    expect(updateTaskSchema.safeParse({ taskId: uuid, changes: { title: 'New' } }).success).toBe(
      true,
    )
  })
})

describe('taskSearchSchema (P-06)', () => {
  it('keeps valid filters and drops invalid ones instead of failing', () => {
    expect(
      taskSearchSchema.parse({
        status: uuid,
        type: 'nope',
        tag: 'not-a-uuid',
        assignee: 'none',
        version: 'backlog',
        task: '42',
        view: 'gantt',
      }),
    ).toEqual({ status: uuid, assignee: 'none', version: 'backlog', task: 42 })
  })

  it('extracts the filters', () => {
    expect(filtersOf({ status: uuid, task: 4, view: 'list' })).toEqual({
      status: uuid,
      type: undefined,
      tag: undefined,
      assignee: undefined,
      version: undefined,
    })
  })
})

describe('addCommentSchema (D-48)', () => {
  it('refuses an empty or too long comment', () => {
    expect(addCommentSchema.safeParse({ taskId: uuid, body: '   ' }).success).toBe(false)
    expect(addCommentSchema.safeParse({ taskId: uuid, body: 'x'.repeat(5001) }).success).toBe(false)
    expect(addCommentSchema.safeParse({ taskId: uuid, body: 'Looks good' }).success).toBe(true)
  })
})
