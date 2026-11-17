import { describe, expect, it } from 'vitest'

import { groupMyTasks, myTaskGroupOf } from '#/features/tasks/my-tasks.rules'

const today = '2026-11-17'
const todo = (dueDate: string | null) => ({ category: 'todo' as const, dueDate })
const doing = (dueDate: string | null) => ({ category: 'in_progress' as const, dueDate })

describe('myTaskGroupOf (D-68)', () => {
  it('places a task by its due date in the viewer calendar', () => {
    expect(myTaskGroupOf(todo('2026-11-16'), today)).toBe('overdue')
    expect(myTaskGroupOf(todo('2026-11-17'), today)).toBe('today')
    expect(myTaskGroupOf(todo('2026-11-18'), today)).toBe('next_7_days')
    expect(myTaskGroupOf(todo('2026-11-24'), today)).toBe('next_7_days')
    expect(myTaskGroupOf(todo('2026-11-25'), today)).toBe('later')
    expect(myTaskGroupOf(todo(null), today)).toBe('no_date')
  })

  it('puts an in-progress task in "In progress" unless it is overdue', () => {
    expect(myTaskGroupOf(doing('2026-11-10'), today)).toBe('overdue')
    expect(myTaskGroupOf(doing('2026-11-17'), today)).toBe('in_progress')
    expect(myTaskGroupOf(doing('2027-01-01'), today)).toBe('in_progress')
    expect(myTaskGroupOf(doing(null), today)).toBe('in_progress')
  })
})

describe('groupMyTasks', () => {
  const task = (
    number: number,
    projectKey: string,
    dueDate: string | null,
    inProgress = false,
  ) => ({
    number,
    projectKey,
    ...(inProgress ? doing(dueDate) : todo(dueDate)),
  })

  it('returns the non-empty groups in page order, each sorted by due date, project and number', () => {
    const groups = groupMyTasks(
      [
        task(3, 'WEB', null),
        task(2, 'API', '2026-11-20'),
        task(1, 'WEB', '2026-11-19'),
        task(9, 'API', '2026-11-19'),
        task(5, 'API', '2026-11-01'),
        task(4, 'WEB', '2026-11-30', true),
      ],
      today,
    )
    expect(groups.map((g) => g.group)).toEqual(['overdue', 'in_progress', 'next_7_days', 'no_date'])
    expect(groups[2].tasks.map((t) => `${t.projectKey}-${t.number}`)).toEqual([
      'API-9',
      'WEB-1',
      'API-2',
    ])
  })

  it('lets the page keep a task in the group it was in', () => {
    const groups = groupMyTasks([task(1, 'WEB', '2026-11-30')], today, () => 'today')
    expect(groups.map((g) => g.group)).toEqual(['today'])
  })
})
