import { describe, expect, it } from 'vitest'

import {
  completionChange,
  datesInOrder,
  describeTaskEvent,
  diffTask,
  formatTaskKey,
  type HistoryLookup,
  isTaskLocked,
  subtaskProgress,
  type TaskFields,
} from './task.rules'

const current: TaskFields = {
  title: 'Login page',
  description: 'Long text',
  type: 'feat',
  statusId: 's-todo',
  versionId: null,
  assigneeId: 'u-ada',
  startDate: null,
  dueDate: '2026-12-01',
  tagIds: ['t-ui', 't-auth'],
}

describe('formatTaskKey (D-20)', () => {
  it('joins the project key and the number', () => {
    expect(formatTaskKey('TSK', 42)).toBe('TSK-42')
  })
})

describe('isTaskLocked (D-45)', () => {
  it('locks only the tasks of a released version', () => {
    expect(isTaskLocked('released')).toBe(true)
    expect(isTaskLocked('planned')).toBe(false)
    expect(isTaskLocked(null)).toBe(false)
  })
})

describe('completionChange (D-07, D-08)', () => {
  it('completes when entering done and reopens when leaving it', () => {
    expect(completionChange('todo', 'done')).toBe('completed')
    expect(completionChange('in_progress', 'done')).toBe('completed')
    expect(completionChange('done', 'todo')).toBe('reopened')
    expect(completionChange('done', 'in_progress')).toBe('reopened')
  })

  it('does nothing within the same side', () => {
    expect(completionChange('todo', 'in_progress')).toBeNull()
    expect(completionChange('done', 'done')).toBeNull()
  })
})

describe('subtaskProgress (BR-081)', () => {
  it('rounds the share of done items', () => {
    expect(subtaskProgress(1, 3)).toBe(33)
    expect(subtaskProgress(3, 3)).toBe(100)
    expect(subtaskProgress(0, 0)).toBe(0)
  })
})

describe('diffTask (D-16)', () => {
  it('keeps only the fields that change, with one event each', () => {
    const { changed, events } = diffTask(current, {
      title: 'Login page',
      type: 'fix',
      statusId: 's-done',
      assigneeId: null,
      versionId: 'v-1',
      dueDate: '2026-12-01',
      startDate: '2026-11-20',
    })
    expect(changed).toEqual({
      type: 'fix',
      statusId: 's-done',
      assigneeId: null,
      versionId: 'v-1',
      startDate: '2026-11-20',
    })
    expect(events).toEqual([
      { type: 'updated', payload: { field: 'type', from: 'feat', to: 'fix' } },
      { type: 'status_changed', payload: { field: 'status', from: 's-todo', to: 's-done' } },
      { type: 'assigned', payload: { field: 'assignee', from: 'u-ada', to: null } },
      { type: 'version_changed', payload: { field: 'version', from: null, to: 'v-1' } },
      { type: 'updated', payload: { field: 'start_date', from: null, to: '2026-11-20' } },
    ])
  })

  it('does not copy the description into the event', () => {
    const { events } = diffTask(current, { description: 'New text' })
    expect(events).toEqual([
      { type: 'updated', payload: { field: 'description', from: null, to: null } },
    ])
  })

  it('compares tags as a set and drops duplicates', () => {
    expect(diffTask(current, { tagIds: ['t-auth', 't-ui'] }).events).toEqual([])
    const { changed, events } = diffTask(current, { tagIds: ['t-ui', 't-ui', 't-bug'] })
    expect(changed.tagIds).toEqual(['t-ui', 't-bug'])
    expect(events).toEqual([
      {
        type: 'updated',
        payload: { field: 'tags', from: ['t-auth', 't-ui'], to: ['t-bug', 't-ui'] },
      },
    ])
  })

  it('returns nothing when nothing changes', () => {
    expect(diffTask(current, { title: 'Login page', assigneeId: 'u-ada' })).toEqual({
      changed: {},
      events: [],
    })
  })
})

describe('describeTaskEvent', () => {
  const lookup: HistoryLookup = {
    status: (id) => ({ 's-todo': 'Todo', 's-done': 'Done' })[id],
    version: (id) => ({ 'v-1': '1.0.0' })[id],
    user: (id) => ({ 'u-ada': 'Ada' })[id],
    tag: (id) => ({ 't-ui': 'ui' })[id],
  }
  const event = (type: string, field?: string, from: unknown = null, to: unknown = null) => ({
    type,
    payload: field ? { field, from: from as string | null, to: to as string | null } : null,
    creditedUserId: null,
  })

  it('names columns, versions and people', () => {
    expect(describeTaskEvent(event('status_changed', 'status', 's-todo', 's-done'), lookup)).toBe(
      'moved it from Todo to Done',
    )
    expect(describeTaskEvent(event('version_changed', 'version', null, 'v-1'), lookup)).toBe(
      'moved it from the backlog to 1.0.0',
    )
    expect(describeTaskEvent(event('assigned', 'assignee', null, 'u-ada'), lookup)).toBe(
      'assigned it to Ada',
    )
    expect(describeTaskEvent(event('assigned', 'assignee', 'u-ada', null), lookup)).toBe(
      'unassigned it',
    )
  })

  it('credits the assignee of a completion (D-08)', () => {
    expect(
      describeTaskEvent({ type: 'completed', payload: null, creditedUserId: 'u-ada' }, lookup),
    ).toBe('completed the task (credited to Ada)')
  })

  it('stays readable when a referenced item is gone', () => {
    expect(describeTaskEvent(event('status_changed', 'status', 's-old', 's-done'), lookup)).toBe(
      'moved it from a deleted column to Done',
    )
    expect(describeTaskEvent(event('assigned', 'assignee', null, 'u-gone'), lookup)).toBe(
      'assigned it to a former member',
    )
  })
})

describe('datesInOrder (P-28 → D-60)', () => {
  it('accepts one date, none, or a start on or before the due date', () => {
    expect(datesInOrder(null, null)).toBe(true)
    expect(datesInOrder('2026-11-20', null)).toBe(true)
    expect(datesInOrder(null, '2026-11-20')).toBe(true)
    expect(datesInOrder('2026-11-20', '2026-11-20')).toBe(true)
    expect(datesInOrder('2026-11-21', '2026-11-20')).toBe(false)
  })
})
