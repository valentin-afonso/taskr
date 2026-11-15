import { describe, expect, it } from 'vitest'

import { defaultStatuses, neighborsAfterStep, transferTargets } from './status.rules'

describe('defaultStatuses (D-05, BR-102)', () => {
  it('creates Backlog, Todo, In progress, Review, Done', () => {
    expect(defaultStatuses.map((s) => s.name)).toEqual([
      'Backlog',
      'Todo',
      'In progress',
      'Review',
      'Done',
    ])
    expect(defaultStatuses.at(-1)?.category).toBe('done')
  })
})

describe('transferTargets (D-43, P-32)', () => {
  const statuses = [
    { id: 'a', category: 'todo' as const },
    { id: 'b', category: 'todo' as const },
    { id: 'c', category: 'in_progress' as const },
    { id: 'd', category: 'done' as const },
  ]

  it('offers the other columns of the same category', () => {
    expect(transferTargets(statuses, 'a').map((s) => s.id)).toEqual(['b'])
  })

  it('offers nothing when the column is alone in its category, or unknown', () => {
    expect(transferTargets(statuses, 'd')).toEqual([])
    expect(transferTargets(statuses, 'z')).toEqual([])
  })
})

describe('neighborsAfterStep', () => {
  const list = ['A', 'B', 'C', 'D'].map((id) => ({ id }))

  it.each([
    ['C', 'up', 'A', 'B'],
    ['B', 'up', null, 'A'],
    ['B', 'down', 'C', 'D'],
    ['C', 'down', 'D', null],
  ] as const)('%s %s → between %s and %s', (id, direction, previousId, nextId) => {
    expect(neighborsAfterStep(list, id, direction)).toEqual({ previousId, nextId })
  })

  it('returns null at the edges', () => {
    expect(neighborsAfterStep(list, 'A', 'up')).toBeNull()
    expect(neighborsAfterStep(list, 'D', 'down')).toBeNull()
  })
})
