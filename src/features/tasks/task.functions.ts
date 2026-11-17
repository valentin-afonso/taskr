import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import { findProjectMembers } from '#/features/projects/server/project-members'
import { findStatuses } from '#/features/statuses/server/statuses'
import { findTags } from '#/features/tags/server/tags'
import { findGantt } from '#/features/tasks/server/gantt'
import {
  addTask,
  editTask,
  findBoard,
  findTask,
  findTasks,
  moveTask as move,
  restoreTask as restore,
  softDeleteTask,
} from '#/features/tasks/server/tasks'
import {
  boardSchema,
  createTaskSchema,
  getTaskSchema,
  moveTaskSchema,
  taskFiltersSchema,
  taskIdSchema,
  updateTaskSchema,
} from '#/features/tasks/task.schemas'
import { findVersions } from '#/features/versions/server/versions'
import { timeZoneOrUtc } from '#/lib/days'

// What the task views need besides the tasks: columns, versions, tags and people, in one request.
export const getTaskOptions = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(async ({ context }) => {
    const [statuses, versions, tags, members] = await Promise.all([
      findStatuses(context.project),
      findVersions(context.project),
      findTags(context.project),
      findProjectMembers(context.project),
    ])
    return {
      statuses: statuses.map(({ id, name, color, category }) => ({ id, name, color, category })),
      versions: versions.map(({ id, name, status }) => ({ id, name, status })),
      tags: tags.map(({ id, name, color }) => ({ id, name, color })),
      // Every workspace member, to name people in the history; only those with a role can be assigned. The email is
      // shown in the hover card of the assignee (list view).
      people: members.map(({ userId, name, email, role }) => ({
        userId,
        name,
        email,
        canBeAssigned: role !== null,
      })),
    }
  })

export type TaskOptions = Awaited<ReturnType<typeof getTaskOptions>>

export const listTasks = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .validator(taskFiltersSchema)
  .handler(({ context, data }) => findTasks(context.project, data))

export type TaskList = Awaited<ReturnType<typeof listTasks>>
export type TaskRow = TaskList['tasks'][number]

// Kanban view (F-15, P-04 → D-54): the cards of each column, in their order.
export const getBoard = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .validator(boardSchema)
  .handler(({ context, data }) => {
    const { limits, ...filters } = data
    return findBoard(context.project, filters, limits)
  })

export type Board = Awaited<ReturnType<typeof getBoard>>

// Gantt view (F-17, P-05 → D-60): dated tasks, unscheduled ones and version milestones, in the viewer's time zone
// (D-23). Dates are changed with updateTask, like in the task detail.
export const getGantt = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .validator(taskFiltersSchema)
  .handler(({ context, data }) =>
    findGantt(context.project, data, timeZoneOrUtc(context.session.user.timezone)),
  )

export type Gantt = Awaited<ReturnType<typeof getGantt>>

// Drag and drop or card menu: anyone who can edit tasks can move them (D-17).
export const moveTask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(moveTaskSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'task.update')
    return move(context.project, data)
  })

// A missing or deleted task answers 404, like a project the viewer cannot see.
export const getTask = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .validator(getTaskSchema)
  .handler(async ({ context, data }) => {
    const found = await findTask(context.project, data.number)
    if (!found) throw notFound()
    return found
  })

export type TaskDetail = Awaited<ReturnType<typeof getTask>>

export const createTask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(createTaskSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'task.create')
    return addTask(context.project, data)
  })

export const updateTask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateTaskSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'task.update')
    return editTask(context.project, data)
  })

// Own tasks for a member, any task for an admin (D-17): checked against the author in softDeleteTask.
export const deleteTask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(taskIdSchema)
  .handler(({ context, data }) => softDeleteTask(context.project, data.taskId))

export const restoreTask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(taskIdSchema)
  .handler(({ context, data }) => restore(context.project, data.taskId))
