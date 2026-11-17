// Command palette (⌘K) and keyboard shortcuts (D-27, D-64): pure rules, shared by the client and the server.

// What the search box asks for. `text` is matched against task titles; `key` / `number` find a task by its key
// (D-20): "ORB-42" (that task), "#42" or "42" (task 42 of every visible project).
export type ParsedSearch = { text: string; key?: string; number?: number }

const taskKeyPattern = /^([a-z][a-z0-9]{0,15})-(\d{1,9})$/i
const taskNumberPattern = /^#?(\d{1,9})$/

export function parseSearchQuery(query: string): ParsedSearch {
  const text = query.trim().replace(/\s+/g, ' ')
  const byKey = taskKeyPattern.exec(text)
  if (byKey) return { text, key: byKey[1].toUpperCase(), number: Number(byKey[2]) }
  const byNumber = taskNumberPattern.exec(text)
  if (byNumber) return { text, number: Number(byNumber[1]) }
  return { text }
}

// Text for a SQL ILIKE pattern, with its wildcards escaped (the default escape character is the backslash).
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`)
}

// Lower case, without accents: "Créer" matches "creer".
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

// Filter of the palette's own items (pages, projects, actions): every word of the query appears somewhere in the
// label or the keywords. An empty query matches everything.
export function matchesQuery(query: string, ...texts: string[]): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = fold(texts.join(' '))
  return words.every((word) => haystack.includes(word))
}

// Keyboard shortcuts (P-20 → D-64), as the help dialog and the palette show them. `sequence`: keys pressed one
// after the other; otherwise together ("Mod" is ⌘ or Ctrl).
export const shortcuts = [
  { id: 'palette', keys: ['Mod', 'K'], sequence: false, label: 'Open the command palette' },
  { id: 'search', keys: ['/'], sequence: false, label: 'Search tasks and projects' },
  { id: 'create', keys: ['C'], sequence: false, label: 'New task (in a project)' },
  { id: 'list', keys: ['G', 'L'], sequence: true, label: 'Go to the list view (in a project)' },
  { id: 'board', keys: ['G', 'K'], sequence: true, label: 'Go to the board (in a project)' },
  { id: 'gantt', keys: ['G', 'G'], sequence: true, label: 'Go to the Gantt view (in a project)' },
  { id: 'my-tasks', keys: ['G', 'M'], sequence: true, label: 'Go to my tasks (in a workspace)' },
  // Handled by the sidebar itself (SidebarProvider, 2026-11-17), listed here for the help.
  { id: 'sidebar', keys: ['Mod', 'B'], sequence: false, label: 'Show or hide the sidebar' },
  { id: 'help', keys: ['?'], sequence: false, label: 'Show keyboard shortcuts' },
] as const

export function shortcutOf(id: ShortcutId) {
  return shortcuts.find((s) => s.id === id) as (typeof shortcuts)[number]
}

export type ShortcutId = (typeof shortcuts)[number]['id']

// Time allowed between the two keys of a sequence (G then L, K, G or M).
export const sequenceTimeout = 1500

// Second key of a "G …" sequence → task view.
export const viewSequences: Record<string, 'list' | 'kanban' | 'gantt'> = {
  l: 'list',
  k: 'kanban',
  g: 'gantt',
}

// What a key press means, given the first key of a pending sequence. Pure, so that it can be tested; the
// component decides beforehand whether shortcuts apply (focus in a field, open dialog…).
export type KeyInput = {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

export type ShortcutResult =
  | { type: 'palette' }
  | { type: 'search' }
  | { type: 'create' }
  | { type: 'help' }
  | { type: 'view'; view: 'list' | 'kanban' | 'gantt' }
  | { type: 'my-tasks' }
  | { type: 'pending' }
  | { type: 'none' }

// ⌘K / Ctrl+K: always available, even from a text field.
export function isPaletteKey(input: KeyInput): boolean {
  return (input.metaKey || input.ctrlKey) && !input.altKey && input.key.toLowerCase() === 'k'
}

export function resolveShortcut(input: KeyInput, pending: 'g' | null): ShortcutResult {
  if (isPaletteKey(input)) return { type: 'palette' }
  // Single keys: no modifier (Shift is allowed, since "?" and "/" need it on some layouts, e.g. AZERTY).
  if (input.ctrlKey || input.metaKey || input.altKey) return { type: 'none' }
  const key = input.key.toLowerCase()
  if (pending === 'g') {
    // G M: my tasks (D-68).
    if (key === 'm') return { type: 'my-tasks' }
    const view = viewSequences[key]
    return view ? { type: 'view', view } : { type: 'none' }
  }
  if (key === 'g') return { type: 'pending' }
  if (key === 'c') return { type: 'create' }
  if (key === '/') return { type: 'search' }
  if (key === '?') return { type: 'help' }
  return { type: 'none' }
}
