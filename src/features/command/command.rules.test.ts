import { describe, expect, it } from 'vitest'

import {
  escapeLikePattern,
  isPaletteKey,
  type KeyInput,
  matchesQuery,
  parseSearchQuery,
  resolveShortcut,
  shortcutOf,
  shortcuts,
} from './command.rules'

const key = (k: string, mods: Partial<KeyInput> = {}): KeyInput => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...mods,
})

describe('parseSearchQuery', () => {
  it('reads a task key, whatever the case', () => {
    expect(parseSearchQuery('orb-42')).toEqual({ text: 'orb-42', key: 'ORB', number: 42 })
    expect(parseSearchQuery('  TSK-7 ')).toEqual({ text: 'TSK-7', key: 'TSK', number: 7 })
  })

  it('reads a bare task number, with or without #', () => {
    expect(parseSearchQuery('42')).toEqual({ text: '42', number: 42 })
    expect(parseSearchQuery('#42')).toEqual({ text: '#42', number: 42 })
  })

  it('keeps anything else as text, with spaces collapsed', () => {
    expect(parseSearchQuery('  fix   login ')).toEqual({ text: 'fix login' })
    expect(parseSearchQuery('v1-beta')).toEqual({ text: 'v1-beta' })
    expect(parseSearchQuery('ORB-')).toEqual({ text: 'ORB-' })
    expect(parseSearchQuery('1234567890')).toEqual({ text: '1234567890' })
  })
})

describe('escapeLikePattern', () => {
  it('escapes the ILIKE wildcards and the escape character', () => {
    expect(escapeLikePattern('100%_done\\')).toBe('100\\%\\_done\\\\')
    expect(escapeLikePattern('plain')).toBe('plain')
  })
})

describe('matchesQuery', () => {
  it('matches everything with an empty query', () => {
    expect(matchesQuery('', 'Anything')).toBe(true)
    expect(matchesQuery('   ', 'Anything')).toBe(true)
  })

  it('needs every word somewhere in the texts, ignoring case and accents', () => {
    expect(matchesQuery('proj sett', 'Project settings')).toBe(true)
    expect(matchesQuery('board', 'Tasks: board', 'kanban columns')).toBe(true)
    expect(matchesQuery('kanban', 'Tasks: board', 'kanban columns')).toBe(true)
    expect(matchesQuery('creer', 'Créer une task')).toBe(true)
    expect(matchesQuery('gantt board', 'Tasks: board')).toBe(false)
  })
})

describe('resolveShortcut (P-20 → D-64)', () => {
  it('opens the palette with ⌘K or Ctrl+K', () => {
    expect(isPaletteKey(key('k', { metaKey: true }))).toBe(true)
    expect(isPaletteKey(key('K', { ctrlKey: true }))).toBe(true)
    expect(isPaletteKey(key('k'))).toBe(false)
    expect(isPaletteKey(key('k', { ctrlKey: true, altKey: true }))).toBe(false)
    expect(resolveShortcut(key('k', { ctrlKey: true }), null)).toEqual({ type: 'palette' })
  })

  it('maps the single keys', () => {
    expect(resolveShortcut(key('c'), null)).toEqual({ type: 'create' })
    expect(resolveShortcut(key('C'), null)).toEqual({ type: 'create' })
    expect(resolveShortcut(key('/'), null)).toEqual({ type: 'search' })
    expect(resolveShortcut(key('?'), null)).toEqual({ type: 'help' })
    expect(resolveShortcut(key('x'), null)).toEqual({ type: 'none' })
  })

  it('accepts Shift, which "?" and "/" need on some layouts, but no other modifier', () => {
    expect(resolveShortcut(key('?'), null)).toEqual({ type: 'help' })
    expect(resolveShortcut(key('c', { ctrlKey: true }), null)).toEqual({ type: 'none' })
    expect(resolveShortcut(key('c', { metaKey: true }), null)).toEqual({ type: 'none' })
    expect(resolveShortcut(key('/', { altKey: true }), null)).toEqual({ type: 'none' })
  })

  it('reads G then L, K or G as a view', () => {
    expect(resolveShortcut(key('g'), null)).toEqual({ type: 'pending' })
    expect(resolveShortcut(key('l'), 'g')).toEqual({ type: 'view', view: 'list' })
    expect(resolveShortcut(key('k'), 'g')).toEqual({ type: 'view', view: 'kanban' })
    expect(resolveShortcut(key('g'), 'g')).toEqual({ type: 'view', view: 'gantt' })
  })

  it('reads G then M as my tasks (D-68)', () => {
    expect(resolveShortcut(key('m'), 'g')).toEqual({ type: 'my-tasks' })
    expect(resolveShortcut(key('M'), 'g')).toEqual({ type: 'my-tasks' })
    expect(resolveShortcut(key('m'), null)).toEqual({ type: 'none' })
  })

  it('drops a sequence on any other second key', () => {
    expect(resolveShortcut(key('c'), 'g')).toEqual({ type: 'none' })
    expect(resolveShortcut(key('x'), 'g')).toEqual({ type: 'none' })
  })

  it('lists each shortcut once, with a label', () => {
    expect(new Set(shortcuts.map((s) => s.id)).size).toBe(shortcuts.length)
    expect(shortcutOf('board').keys).toEqual(['G', 'K'])
    expect(shortcutOf('board').sequence).toBe(true)
  })
})
