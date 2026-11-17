// Task schemas, shared by the client (forms, URL search params) and the server (server function validators).
// Lengths are bounded (D-48): title 200, description 20 000, comment 5 000.
import { z } from 'zod'

import { projectKeySchema } from '#/features/projects/project.schemas'
import { ganttZooms } from '#/features/tasks/gantt.rules'
import { boardColumnLimit, boardColumnMaxLimit } from '#/features/tasks/kanban.rules'
import { datesInOrder, datesOrderMessage, taskTypes } from '#/features/tasks/task.rules'

export const taskTitleSchema = z.string().trim().min(1, 'The title cannot be empty.').max(200)
// Markdown (D-19).
export const taskDescriptionSchema = z.string().trim().max(20_000)
export const taskTypeSchema = z.enum(taskTypes)
// Planning dates, YYYY-MM-DD (D-07); start ≤ due (P-28 → D-60), checked below, by the server against the stored
// dates, and by the database.
export const taskDateSchema = z.iso.date().nullable()
// Better Auth user ids are text.
export const userIdSchema = z.string().min(1).max(128)
export const tagIdsSchema = z.array(z.uuid()).max(20)
// Task numbers as they appear in URLs (/tasks/42, ?task=42).
export const taskNumberSchema = z.coerce.number().int().positive().max(2_147_483_647)

const taskFields = {
  title: taskTitleSchema,
  description: taskDescriptionSchema,
  type: taskTypeSchema,
  statusId: z.uuid(),
  versionId: z.uuid().nullable(),
  assigneeId: userIdSchema.nullable(),
  startDate: taskDateSchema,
  dueDate: taskDateSchema,
  tagIds: tagIdsSchema,
}

export const createTaskSchema = z
  .object({
    ...taskFields,
    description: taskDescriptionSchema.default(''),
    tagIds: tagIdsSchema.default([]),
    startDate: taskDateSchema.default(null),
    dueDate: taskDateSchema.default(null),
  })
  .refine((t) => datesInOrder(t.startDate, t.dueDate), {
    message: datesOrderMessage,
    path: ['dueDate'],
  })

// One or several fields; the server ignores those that do not change.
export const updateTaskSchema = z.object({
  taskId: z.uuid(),
  changes: z
    .object(taskFields)
    .partial()
    .refine((changes) => Object.keys(changes).length > 0, 'Nothing to change.')
    // When only one date is sent, the server checks it against the stored one.
    .refine((c) => datesInOrder(c.startDate ?? null, c.dueDate ?? null), {
      message: datesOrderMessage,
      path: ['dueDate'],
    }),
})

export const taskIdSchema = z.object({ taskId: z.uuid() })
export const getTaskSchema = z.object({ number: taskNumberSchema })

// Task list filters (P-06 → D-52): shared by the views, kept in the URL. Invalid values are dropped rather than
// failing the page, so an old or hand-edited link still opens.
export const taskFiltersSchema = z.object({
  status: z.uuid().optional().catch(undefined),
  type: taskTypeSchema.optional().catch(undefined),
  tag: z.uuid().optional().catch(undefined),
  // 'none' = unassigned tasks.
  assignee: userIdSchema.optional().catch(undefined),
  // 'backlog' = tasks without a version (D-01).
  version: z
    .union([z.literal('backlog'), z.uuid()])
    .optional()
    .catch(undefined),
})

export type TaskFilters = z.infer<typeof taskFiltersSchema>

// Board: the filters, and the number of cards to show in the columns where "Load more" was used (P-04 → D-54).
export const boardLimitsSchema = z
  .record(z.uuid(), z.number().int().min(boardColumnLimit).max(boardColumnMaxLimit))
  .refine((limits) => Object.keys(limits).length <= 100, 'Too many columns.')
export const boardSchema = taskFiltersSchema.extend({ limits: boardLimitsSchema.default({}) })

// Board move: the target column and the neighbors there (see TaskMove in kanban.rules.ts).
export const moveTaskSchema = z
  .object({
    taskId: z.uuid(),
    statusId: z.uuid(),
    previousId: z.uuid().nullable(),
    nextId: z.uuid().nullable(),
  })
  .refine(
    (move) => move.previousId !== move.taskId && move.nextId !== move.taskId,
    'A task cannot be its own neighbor.',
  )

// Views of /tasks (BR-140): list (phase 4), kanban (phase 5), gantt (phase 8).
export const taskViews = ['list', 'kanban', 'gantt'] as const
export type TaskView = (typeof taskViews)[number]

// Search params of /tasks: the filters, the view (the list when absent, so that phase 4 links keep working) and the
// task open in the Sheet (?task=42, D-47), and the zoom of the Gantt (D-60; the week when absent). `new` opens the
// creation form (the "C" shortcut and the "New task" action of ⌘K, D-64); the page removes it once the form is
// closed.
export const taskSearchSchema = taskFiltersSchema.extend({
  view: z.enum(taskViews).optional().catch(undefined),
  zoom: z.enum(ganttZooms).optional().catch(undefined),
  task: taskNumberSchema.optional().catch(undefined),
  new: z.literal(true).optional().catch(undefined),
})

export type TaskSearch = z.infer<typeof taskSearchSchema>

// Sub-tasks: checklist items (D-06).
export const subtaskTitleSchema = z.string().trim().min(1).max(200)
export const addSubtaskSchema = z.object({ taskId: z.uuid(), title: subtaskTitleSchema })
export const updateSubtaskSchema = z.object({
  taskId: z.uuid(),
  subtaskId: z.uuid(),
  title: subtaskTitleSchema.optional(),
  done: z.boolean().optional(),
})
export const deleteSubtaskSchema = z.object({ taskId: z.uuid(), subtaskId: z.uuid() })

// Comments: Markdown (D-19), not editable (O-16 → D-52).
export const commentBodySchema = z.string().trim().min(1, 'Write something first.').max(5000)
export const addCommentSchema = z.object({ taskId: z.uuid(), body: commentBodySchema })
export const deleteCommentSchema = z.object({ commentId: z.uuid() })

export type CreateTaskInput = z.infer<typeof createTaskSchema>
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>
export type MoveTaskInput = z.infer<typeof moveTaskSchema>
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>

// The filters part of the search params (the list query key and request).
export function filtersOf(search: TaskSearch): TaskFilters {
  const { status, type, tag, assignee, version } = search
  return { status, type, tag, assignee, version }
}

// My tasks (D-68): /w/$ws/my-tasks?project=KEY. An invalid key is dropped, like the other filters.
export const myTasksSearchSchema = z.object({
  project: projectKeySchema.optional().catch(undefined),
})

export type MyTasksSearch = z.infer<typeof myTasksSearchSchema>
