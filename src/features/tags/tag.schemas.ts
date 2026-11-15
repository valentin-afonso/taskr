// Tag schemas, shared by the client (forms) and the server (server function validators).
import { z } from 'zod'

import { colorNames } from '#/lib/colors'

export const tagNameSchema = z.string().trim().min(1).max(32)

const tagFields = { name: tagNameSchema, color: z.enum(colorNames) }

export const createTagSchema = z.object(tagFields)
export const updateTagSchema = z.object({ tagId: z.uuid(), ...tagFields })
export const deleteTagSchema = z.object({ tagId: z.uuid() })

export type CreateTagInput = z.infer<typeof createTagSchema>
export type UpdateTagInput = z.infer<typeof updateTagSchema>
