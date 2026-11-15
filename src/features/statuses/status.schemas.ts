// Kanban column schemas, shared by the client (forms) and the server (server function validators).
import { z } from 'zod'

import { statusCategories } from '#/features/statuses/status.rules'
import { colorNames } from '#/lib/colors'

export const statusNameSchema = z.string().trim().min(1).max(32)

const statusFields = {
  name: statusNameSchema,
  color: z.enum(colorNames),
  category: z.enum(statusCategories),
}

export const createStatusSchema = z.object(statusFields)

export const updateStatusSchema = z.object({ statusId: z.uuid(), ...statusFields })

// The server puts the column between these two neighbors (null = start or end of the board).
export const moveStatusSchema = z.object({
  statusId: z.uuid(),
  previousId: z.uuid().nullable(),
  nextId: z.uuid().nullable(),
})

// targetId: column that receives the tasks (D-43); not needed for an empty column.
export const deleteStatusSchema = z.object({
  statusId: z.uuid(),
  targetId: z.uuid().nullable(),
})

export type CreateStatusInput = z.infer<typeof createStatusSchema>
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>
export type MoveStatusInput = z.infer<typeof moveStatusSchema>
export type DeleteStatusInput = z.infer<typeof deleteStatusSchema>
