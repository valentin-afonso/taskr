import { describe, expect, it } from 'vitest'

import {
  applyMove,
  type BoardColumn,
  columnItems,
  columnOf,
  isSamePlace,
  moveToColumn,
  moveToEnd,
  placeOf,
  reorderInColumn,
  stepMove,
} from './kanban.rules'

const items = () => ({ todo: ['a', 'b', 'c'], doing: ['d'], done: [] as string[] })

describe('columnItems', () => {
  it('lists every column in the given order, empty ones included', () => {
    const columns: BoardColumn<{ id: string }>[] = [
      { statusId: 'doing', total: 1, hasMore: false, tasks: [{ id: 'd' }] },
    ]
    expect(columnItems(['todo', 'doing'], columns)).toEqual({ todo: [], doing: ['d'] })
  })
})

describe('columnOf', () => {
  it('finds the column of a card, or the column itself', () => {
    expect(columnOf(items(), 'b')).toBe('todo')
    expect(columnOf(items(), 'done')).toBe('done')
    expect(columnOf(items(), 'x')).toBeNull()
  })
})

describe('moveToColumn', () => {
  it('moves the card into another column at the index', () => {
    expect(moveToColumn(items(), 'b', 'doing', 0)).toEqual({
      todo: ['a', 'c'],
      doing: ['b', 'd'],
      done: [],
    })
  })

  it('clamps the index and accepts an empty column', () => {
    expect(moveToColumn(items(), 'a', 'done', 5).done).toEqual(['a'])
    expect(moveToColumn(items(), 'a', 'doing', -1).doing).toEqual(['a', 'd'])
  })

  it('does nothing within the same column or for an unknown column', () => {
    const before = items()
    expect(moveToColumn(before, 'a', 'todo', 2)).toBe(before)
    expect(moveToColumn(before, 'a', 'nope', 0)).toBe(before)
  })
})

describe('reorderInColumn', () => {
  it('puts the card in the place of the other one', () => {
    expect(reorderInColumn(items(), 'a', 'c').todo).toEqual(['b', 'c', 'a'])
    expect(reorderInColumn(items(), 'c', 'a').todo).toEqual(['c', 'a', 'b'])
  })

  it('ignores a card of another column', () => {
    const before = items()
    expect(reorderInColumn(before, 'a', 'd')).toBe(before)
  })
})

describe('placeOf / isSamePlace', () => {
  it('gives the column and the neighbors', () => {
    expect(placeOf(items(), 'b')).toEqual({
      taskId: 'b',
      statusId: 'todo',
      previousId: 'a',
      nextId: 'c',
    })
    expect(placeOf(items(), 'd')).toEqual({
      taskId: 'd',
      statusId: 'doing',
      previousId: null,
      nextId: null,
    })
  })

  it('detects a drop at the same place', () => {
    const before = items()
    const same = placeOf(before, 'b')
    const moved = placeOf(reorderInColumn(before, 'b', 'c'), 'b')
    if (!same || !moved) throw new Error('card not found')
    expect(isSamePlace(before, same)).toBe(true)
    expect(isSamePlace(before, moved)).toBe(false)
  })
})

describe('stepMove', () => {
  it('moves one step up or down', () => {
    expect(stepMove(items(), 'b', 'up')).toMatchObject({ previousId: null, nextId: 'a' })
    expect(stepMove(items(), 'b', 'down')).toMatchObject({ previousId: 'c', nextId: null })
    expect(stepMove(items(), 'a', 'down')).toMatchObject({ previousId: 'b', nextId: 'c' })
  })

  it('stops at the edges', () => {
    expect(stepMove(items(), 'a', 'up')).toBeNull()
    expect(stepMove(items(), 'c', 'down')).toBeNull()
  })
})

describe('applyMove', () => {
  type Card = { id: string; statusId: string }
  const card = (id: string, statusId: string): Card => ({ id, statusId })
  const board = (): BoardColumn<Card>[] => [
    {
      statusId: 'todo',
      total: 3,
      hasMore: false,
      tasks: [card('a', 'todo'), card('b', 'todo'), card('c', 'todo')],
    },
    { statusId: 'doing', total: 1, hasMore: false, tasks: [card('d', 'doing')] },
  ]
  const ids = (columns: BoardColumn<Card>[], statusId: string) =>
    columns.find((c) => c.statusId === statusId)?.tasks.map((t) => t.id)

  it('moves a card to another column, after its previous neighbor', () => {
    const after = applyMove(board(), {
      taskId: 'a',
      statusId: 'doing',
      previousId: 'd',
      nextId: null,
    })
    expect(ids(after, 'todo')).toEqual(['b', 'c'])
    expect(ids(after, 'doing')).toEqual(['d', 'a'])
    expect(after.find((c) => c.statusId === 'doing')?.tasks[1].statusId).toBe('doing')
    expect(after.map((c) => c.total)).toEqual([2, 2])
  })

  it('places a card before its next neighbor, within the column', () => {
    const after = applyMove(board(), {
      taskId: 'c',
      statusId: 'todo',
      previousId: null,
      nextId: 'a',
    })
    expect(ids(after, 'todo')).toEqual(['c', 'a', 'b'])
    expect(after[0].total).toBe(3)
  })

  it('creates the column when it had no card, and appends when there are no neighbors', () => {
    const after = applyMove(board(), moveToEnd('b', 'done'))
    expect(ids(after, 'done')).toEqual(['b'])
    expect(applyMove(board(), moveToEnd('a', 'todo'))[0].tasks.map((t) => t.id)).toEqual([
      'b',
      'c',
      'a',
    ])
  })

  it('leaves the board unchanged for an unknown card', () => {
    const before = board()
    expect(applyMove(before, moveToEnd('x', 'todo'))).toBe(before)
  })
})
