// My tasks (D-68): the open tasks assigned to the viewer in the projects of a workspace, grouped by what is due.
// Pure functions shared by the server (counts of the sidebar badge) and the client (groups of the page). Days are
// calendar days in the viewer's time zone (D-23, see #/lib/days).
import type { StatusCategory } from '#/features/statuses/status.rules'
import { addDays, type Day } from '#/lib/days'

// Groups in page order. A task is in the first one that applies (D-68): an overdue task stays in "Overdue" even
// when it is in progress, an in-progress task that is not overdue goes to "In progress" whatever its due date.
export const myTaskGroups = [
  'overdue',
  'in_progress',
  'today',
  'next_7_days',
  'later',
  'no_date',
] as const
export type MyTaskGroup = (typeof myTaskGroups)[number]

export const myTaskGroupLabels: Record<MyTaskGroup, string> = {
  overdue: 'Overdue',
  in_progress: 'In progress',
  today: 'Today',
  next_7_days: 'Next 7 days',
  later: 'Later',
  no_date: 'No due date',
}

// "Next 7 days": due from tomorrow to today + 7, rolling (not the calendar week, which is almost over on Sunday).
export const nextDays = 7

// Only the due date places a task (D-68): the start date is shown, never used to group.
export type GroupableTask = { category: StatusCategory; dueDate: Day | null }

export function myTaskGroupOf(task: GroupableTask, today: Day): MyTaskGroup {
  if (task.dueDate !== null && task.dueDate < today) return 'overdue'
  if (task.category === 'in_progress') return 'in_progress'
  if (task.dueDate === null) return 'no_date'
  if (task.dueDate === today) return 'today'
  if (task.dueDate <= addDays(today, nextDays)) return 'next_7_days'
  return 'later'
}

type SortableTask = GroupableTask & { projectKey: string; number: number }

// Within a group: soonest due first (no due date last), then by project key and task number.
export function compareMyTasks(a: SortableTask, b: SortableTask): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1
    if (b.dueDate === null) return -1
    return a.dueDate < b.dueDate ? -1 : 1
  }
  if (a.projectKey !== b.projectKey) return a.projectKey < b.projectKey ? -1 : 1
  return a.number - b.number
}

// The non-empty groups, in page order, each sorted. `groupOf` lets the page keep a task where it was when it went to
// done on this page (D-68: it stays there, struck through, until the next load).
export function groupMyTasks<T extends SortableTask>(
  tasks: T[],
  today: Day,
  groupOf: (task: T) => MyTaskGroup = (task) => myTaskGroupOf(task, today),
): { group: MyTaskGroup; tasks: T[] }[] {
  const buckets = new Map<MyTaskGroup, T[]>()
  for (const task of tasks) {
    const group = groupOf(task)
    buckets.set(group, [...(buckets.get(group) ?? []), task])
  }
  return myTaskGroups
    .filter((group) => buckets.has(group))
    .map((group) => ({ group, tasks: (buckets.get(group) ?? []).sort(compareMyTasks) }))
}
