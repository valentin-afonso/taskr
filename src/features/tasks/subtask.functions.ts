import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import { addSubtask, dropSubtask, editSubtask } from '#/features/tasks/server/subtasks'
import {
  addSubtaskSchema,
  deleteSubtaskSchema,
  updateSubtaskSchema,
} from '#/features/tasks/task.schemas'

// Sub-tasks are part of the task: changing them is editing the task (D-17, any project member).
export const createSubtask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(addSubtaskSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'task.update')
    return addSubtask(context.project, data.taskId, data.title)
  })

export const updateSubtask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateSubtaskSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'task.update')
    return editSubtask(context.project, data)
  })

export const deleteSubtask = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(deleteSubtaskSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'task.update')
    return dropSubtask(context.project, data.taskId, data.subtaskId)
  })
