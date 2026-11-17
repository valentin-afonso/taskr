// TanStack Query options of the task views (P-03 → D-52). Loaders fill the cache during SSR; components read it
// and mutations invalidate it.
import { queryOptions } from '@tanstack/react-query'

import type { ProjectRef } from '#/features/projects/project.schemas'
import { listComments } from '#/features/tasks/comment.functions'
import type { BoardLimits } from '#/features/tasks/kanban.rules'
import { getMyDueCount, listMyTasks } from '#/features/tasks/my-tasks.functions'
import {
  getBoard,
  getGantt,
  getTask,
  getTaskOptions,
  listTasks,
} from '#/features/tasks/task.functions'
import type { TaskFilters } from '#/features/tasks/task.schemas'

const projectKey = (ref: ProjectRef) => ['project', ref.workspace, ref.project] as const

export const taskKeys = {
  // Every task query of the project: lists, details, comments. Invalidated after a task change.
  all: (ref: ProjectRef) => [...projectKey(ref), 'tasks'] as const,
  list: (ref: ProjectRef, filters: TaskFilters) => [...taskKeys.all(ref), 'list', filters] as const,
  // Every board of the project (any filters): cancelled before an optimistic move.
  boards: (ref: ProjectRef) => [...taskKeys.all(ref), 'board'] as const,
  board: (ref: ProjectRef, filters: TaskFilters, limits: BoardLimits) =>
    [...taskKeys.boards(ref), filters, limits] as const,
  // Every Gantt of the project (any filters): updated optimistically when a bar is dragged.
  gantts: (ref: ProjectRef) => [...taskKeys.all(ref), 'gantt'] as const,
  gantt: (ref: ProjectRef, filters: TaskFilters) => [...taskKeys.gantts(ref), filters] as const,
  detail: (ref: ProjectRef, number: number) => [...taskKeys.all(ref), 'detail', number] as const,
  comments: (ref: ProjectRef, taskId: string) =>
    [...taskKeys.all(ref), 'comments', taskId] as const,
  options: (ref: ProjectRef) => [...projectKey(ref), 'task-options'] as const,
}

const refOf = (ref: ProjectRef) => ({ workspace: ref.workspace, project: ref.project })

export const taskOptionsQuery = (ref: ProjectRef) =>
  queryOptions({
    queryKey: taskKeys.options(ref),
    queryFn: () => getTaskOptions({ data: refOf(ref) }),
    // Columns, versions, tags and members change rarely.
    staleTime: 60_000,
  })

export const taskListQuery = (ref: ProjectRef, filters: TaskFilters) =>
  queryOptions({
    queryKey: taskKeys.list(ref, filters),
    queryFn: () => listTasks({ data: { ...refOf(ref), ...filters } }),
  })

export const boardQuery = (ref: ProjectRef, filters: TaskFilters, limits: BoardLimits = {}) =>
  queryOptions({
    queryKey: taskKeys.board(ref, filters, limits),
    queryFn: () => getBoard({ data: { ...refOf(ref), ...filters, limits } }),
  })

export const ganttQuery = (ref: ProjectRef, filters: TaskFilters) =>
  queryOptions({
    queryKey: taskKeys.gantt(ref, filters),
    queryFn: () => getGantt({ data: { ...refOf(ref), ...filters } }),
  })

export const taskQuery = (ref: ProjectRef, number: number) =>
  queryOptions({
    queryKey: taskKeys.detail(ref, number),
    queryFn: () => getTask({ data: { ...refOf(ref), number } }),
  })

// My tasks (D-68): they span the projects of a workspace, so a task change anywhere may change them. Every
// mutation invalidates them (MutationCache in src/router.tsx), wherever it happens.
export const myTaskKeys = {
  all: ['my-tasks'] as const,
  list: (workspace: string) => [...myTaskKeys.all, workspace, 'list'] as const,
  dueCount: (workspace: string) => [...myTaskKeys.all, workspace, 'due-count'] as const,
}

export const myTasksQuery = (workspace: string) =>
  queryOptions({
    queryKey: myTaskKeys.list(workspace),
    queryFn: () => listMyTasks({ data: { workspace } }),
  })

export const myDueCountQuery = (workspace: string) =>
  queryOptions({
    queryKey: myTaskKeys.dueCount(workspace),
    queryFn: () => getMyDueCount({ data: { workspace } }),
  })

// D-18: refreshed every ~5 s while the task is open (the query only exists then) and when the tab gets focus
// back; nothing while the tab is in the background.
export const commentsQuery = (ref: ProjectRef, taskId: string) =>
  queryOptions({
    queryKey: taskKeys.comments(ref, taskId),
    queryFn: () => listComments({ data: { ...refOf(ref), taskId } }),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
  })
