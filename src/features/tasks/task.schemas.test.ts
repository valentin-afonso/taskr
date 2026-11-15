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

  it('refuses a start after the due date when both are sent (P-28 → D-60)', () => {
    const dates = (startDate: string, dueDate: string) =>
      updateTaskSchema.safeParse({ taskId: uuid, changes: { startDate, dueDate } }).success
    expect(dates('2026-11-20', '2026-11-10')).toBe(false)
    expect(dates('2026-11-10', '2026-11-10')).toBe(true)
    const base = { title: 'ok', type: 'feat', statusId: uuid, versionId: null, assigneeId: null }
    expect(
      createTaskSchema.safeParse({ ...base, startDate: '2026-11-20', dueDate: '2026-11-10' })
        .success,
    ).toBe(false)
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
        view: 'timeline',
        zoom: 'year',
      }),
    ).toEqual({ status: uuid, assignee: 'none', version: 'backlog', task: 42 })
  })

  it('keeps the Gantt view and its zoom (D-60)', () => {
    expect(taskSearchSchema.parse({ view: 'gantt', zoom: 'month' })).toEqual({
      view: 'gantt',
      zoom: 'month',
    })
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
