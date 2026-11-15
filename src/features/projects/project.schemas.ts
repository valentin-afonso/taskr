// Project schemas, shared by the client and the server.
import { z } from 'zod'

import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

// Project key as it appears in URLs (/w/$workspace/p/$project). Only bounded: the format below is checked at
// creation, and a wrong key in a URL simply answers 404.
export const projectKeySchema = z.string().min(1).max(16)

// Format of a new key (P-28, applied in Zod only, D-51): 2 to 6 uppercase letters or digits, starting with a
// letter. The key cannot change after creation (D-50).
export const projectKeyFormat = /^[A-Z][A-Z0-9]{1,5}$/
export const newProjectKeySchema = z
  .string()
  .trim()
  .regex(projectKeyFormat, 'Use 2 to 6 uppercase letters or digits, starting with a letter.')

// Identifies a project in every project server function input. Loose object: projectMiddleware validates these two
// fields and passes the rest of the input on to the server function's own validator.
export const projectRefSchema = z.looseObject({
  workspace: workspaceSlugSchema,
  project: projectKeySchema,
})

export type ProjectRef = z.infer<typeof projectRefSchema>

export const projectNameSchema = z.string().trim().min(2).max(80)
// Markdown (D-19), bounded (D-48).
export const projectDescriptionSchema = z.string().trim().max(5000)

export const createProjectSchema = z.object({
  key: newProjectKeySchema,
  name: projectNameSchema,
  description: projectDescriptionSchema,
})

export const updateProjectSchema = z.object({
  name: projectNameSchema,
  description: projectDescriptionSchema,
})

// Project members: workspace members only (D-41), referenced by their workspace membership id.
export const setProjectMemberSchema = z.object({
  memberId: z.string().min(1).max(128),
  role: z.enum(['admin', 'member']),
})

export const removeProjectMemberSchema = z.object({ memberId: z.string().min(1).max(128) })

export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>
export type SetProjectMemberInput = z.infer<typeof setProjectMemberSchema>
