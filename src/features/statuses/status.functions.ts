import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import {
  addStatus,
  dropStatus,
  editStatus,
  findStatuses,
  reorderStatus,
} from '#/features/statuses/server/statuses'
import {
  createStatusSchema,
  deleteStatusSchema,
  moveStatusSchema,
  updateStatusSchema,
} from '#/features/statuses/status.schemas'

// Every project member sees the columns (the board needs them); only admins change them (D-17, BR-107).
export const listStatuses = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) => findStatuses(context.project))

export type StatusRow = Awaited<ReturnType<typeof listStatuses>>[number]

export const createStatus = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(createStatusSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'status.manage')
    return addStatus(context.project, data)
  })

export const updateStatus = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateStatusSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'status.manage')
    return editStatus(context.project, data)
  })

export const moveStatus = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(moveStatusSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'status.manage')
    return reorderStatus(context.project, data)
  })

export const deleteStatus = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(deleteStatusSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'status.manage')
    return dropStatus(context.project, data)
  })
