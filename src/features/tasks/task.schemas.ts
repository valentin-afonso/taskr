// Task schemas, shared by the client (forms, URL search params) and the server (server function validators).
// Lengths are bounded (D-48): title 200, description 20 000, comment 5 000.
import { z } from 'zod'

import { taskTypes } from '#/features/tasks/task.rules'

export const taskTitleSchema = z.string().trim().min(1, 'The title cannot be empty.').max(200)
// Markdown (D-19).
export const taskDescriptionSchema = z.string().trim().max(20_000)
export const taskTypeSchema = z.enum(taskTypes)
// Planning dates, YYYY-MM-DD (D-07). No start ≤ due check: P-28 is not validated (D-49, D-51).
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

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskDescriptionSchema.default(''),
  tagIds: tagIdsSchema.default([]),
  startDate: taskDateSchema.default(null),
  dueDate: taskDateSchema.default(null),
})

// One or several fields; the server ignores those that do not change.
export const updateTaskSchema = z.object({
  taskId: z.uuid(),
  changes: z
    .object(taskFields)
    .partial()
    .refine((changes) => Object.keys(changes).length > 0, 'Nothing to change.'),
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

// Search params of /tasks: the filters, the view (kanban and gantt come in phases 5 and 8) and the task open in
// the Sheet (?task=42, D-47).
export const taskSearchSchema = taskFiltersSchema.extend({
  view: z.enum(['list']).optional().catch(undefined),
  task: taskNumberSchema.optional().catch(undefined),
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
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>

// The filters part of the search params (the list query key and request).
export function filtersOf(search: TaskSearch): TaskFilters {
  const { status, type, tag, assignee, version } = search
  return { status, type, tag, assignee, version }
}
