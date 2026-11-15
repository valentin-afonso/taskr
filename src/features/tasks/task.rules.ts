// Task rules: pure functions shared by the client (what to show) and the server (what to write).
// See docs/specs/functional-spec.md §4.
import type { StatusCategory } from '#/features/statuses/status.rules'

// Conventional Commits types (D-13), same list as the `task_type` enum of the database (D-49; P-26 not validated).
export const taskTypes = ['feat', 'fix', 'perf', 'chore', 'style', 'test'] as const
export type TaskType = (typeof taskTypes)[number]

export const taskTypeLabels: Record<TaskType, string> = {
  feat: 'Feature',
  fix: 'Bug fix',
  perf: 'Performance',
  chore: 'Chore',
  style: 'Style',
  test: 'Test',
}

// Volume limits per task (O-28 → D-52), checked in the insert statement itself.
export const maxSubtasksPerTask = 100
export const maxCommentsPerTask = 1000

// Shown as KEY-number, e.g. TSK-42 (D-20).
export function formatTaskKey(projectKey: string, number: number): string {
  return `${projectKey}-${number}`
}

// A task of a released version is locked: no change, no move, no delete; comments stay open (D-45).
export function isTaskLocked(versionStatus: 'planned' | 'released' | null): boolean {
  return versionStatus === 'released'
}

export const lockedTaskMessage =
  'This task belongs to a released version: it is locked. Unrelease the version to change it.'

// Entering a done column completes the task; leaving it reopens it (D-07, D-08, BR-104).
export function completionChange(
  from: StatusCategory,
  to: StatusCategory,
): 'completed' | 'reopened' | null {
  if (from !== 'done' && to === 'done') return 'completed'
  if (from === 'done' && to !== 'done') return 'reopened'
  return null
}

// P-28 → D-60: a task cannot end before it starts. One date, or none, is always fine. YYYY-MM-DD strings compare
// like the dates they write.
export function datesInOrder(startDate: string | null, dueDate: string | null): boolean {
  return startDate === null || dueDate === null || startDate <= dueDate
}

export const datesOrderMessage = 'The start date must be on or before the due date.'

// Sub-task progress bar (D-06, BR-081), computed from counts (P-10: no stored counter).
export function subtaskProgress(done: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((done / total) * 100)
}

// The editable fields of a task, as the server stores them.
export type TaskFields = {
  title: string
  description: string
  type: TaskType
  statusId: string
  versionId: string | null
  assigneeId: string | null
  startDate: string | null
  dueDate: string | null
  tagIds: string[]
}

export type TaskChanges = Partial<TaskFields>

// Same shape as TaskEventPayload in the database schema (src/server/db/schema/activity.ts).
export type TaskEventValue = string | string[] | null

// History events written for a change (D-16). Kinds limited to the existing enum (D-49, P-08 not validated):
// leaving a done column is a plain `status_changed`; `completed` is added by the server with the assignee.
export type TaskEventDraft = {
  type: 'updated' | 'status_changed' | 'assigned' | 'version_changed'
  payload: { field: string; from: TaskEventValue; to: TaskEventValue }
}

function sameTags(a: string[], b: string[]): boolean {
  const sortedA = [...a].sort()
  const sortedB = [...b].sort()
  return sortedA.length === sortedB.length && sortedA.every((id, i) => id === sortedB[i])
}

// Keeps only the fields that really change, and lists one history event per changed field. The description is
// not copied into the event (it can be 20 000 characters long): the event only says that it changed.
export function diffTask(
  current: TaskFields,
  changes: TaskChanges,
): { changed: TaskChanges; events: TaskEventDraft[] } {
  const changed: TaskChanges = {}
  const events: TaskEventDraft[] = []

  for (const field of Object.keys(changes) as (keyof TaskFields)[]) {
    const next = changes[field]
    if (next === undefined) continue
    const before = current[field]
    if (field === 'tagIds') {
      const tags = [...new Set(next as string[])]
      if (sameTags(before as string[], tags)) continue
      changed.tagIds = tags
      events.push({
        type: 'updated',
        payload: { field: 'tags', from: [...(before as string[])].sort(), to: [...tags].sort() },
      })
      continue
    }
    if (before === next) continue
    Object.assign(changed, { [field]: next })
    switch (field) {
      case 'statusId':
        events.push({
          type: 'status_changed',
          payload: { field: 'status', from: before, to: next },
        })
        break
      case 'assigneeId':
        events.push({ type: 'assigned', payload: { field: 'assignee', from: before, to: next } })
        break
      case 'versionId':
        events.push({
          type: 'version_changed',
          payload: { field: 'version', from: before, to: next },
        })
        break
      case 'description':
        events.push({ type: 'updated', payload: { field: 'description', from: null, to: null } })
        break
      default:
        events.push({
          type: 'updated',
          payload: {
            field: field === 'startDate' ? 'start_date' : field === 'dueDate' ? 'due_date' : field,
            from: before,
            to: next,
          },
        })
    }
  }
  return { changed, events }
}

// Names used to describe history events; a missing id (deleted column, former member) gets a neutral label.
export type HistoryLookup = {
  status: (id: string) => string | undefined
  version: (id: string) => string | undefined
  user: (id: string) => string | undefined
  tag: (id: string) => string | undefined
}

export type HistoryEvent = {
  type: string
  payload: { field: string; from: TaskEventValue; to: TaskEventValue } | null
  creditedUserId: string | null
}

const asId = (value: unknown) => (typeof value === 'string' ? value : null)

// One line of the task history, without the actor (shown separately): "moved from Todo to Done".
export function describeTaskEvent(event: HistoryEvent, lookup: HistoryLookup): string {
  const p = event.payload
  const status = (v: unknown) =>
    asId(v) ? (lookup.status(asId(v) as string) ?? 'a deleted column') : 'none'
  const version = (v: unknown) =>
    asId(v) ? (lookup.version(asId(v) as string) ?? 'a deleted version') : 'the backlog'
  const person = (v: unknown) =>
    asId(v) ? (lookup.user(asId(v) as string) ?? 'a former member') : null
  const tags = (v: unknown) =>
    Array.isArray(v) && v.length > 0
      ? v.map((id) => lookup.tag(String(id)) ?? 'deleted tag').join(', ')
      : 'none'
  const value = (v: unknown) => (v === null || v === undefined || v === '' ? 'none' : String(v))

  switch (event.type) {
    case 'created':
      return 'created the task'
    case 'commented':
      return 'commented'
    case 'completed': {
      const credited = person(event.creditedUserId)
      return credited ? `completed the task (credited to ${credited})` : 'completed the task'
    }
    case 'status_changed':
      return `moved it from ${status(p?.from)} to ${status(p?.to)}`
    case 'assigned': {
      const to = person(p?.to)
      return to ? `assigned it to ${to}` : 'unassigned it'
    }
    case 'version_changed':
      return `moved it from ${version(p?.from)} to ${version(p?.to)}`
    case 'updated':
      switch (p?.field) {
        case 'title':
          return `renamed it to “${value(p.to)}”`
        case 'description':
          return 'edited the description'
        case 'type':
          return `changed the type from ${value(p.from)} to ${value(p.to)}`
        case 'tags':
          return `changed the tags to ${tags(p.to)}`
        case 'start_date':
          return `set the start date to ${value(p.to)}`
        case 'due_date':
          return `set the due date to ${value(p.to)}`
        default:
          return 'updated the task'
      }
    default:
      return 'updated the task'
  }
}
