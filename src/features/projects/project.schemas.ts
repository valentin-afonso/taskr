// Project schemas, shared by the client and the server.
import { z } from 'zod'

import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

// Project key as it appears in URLs (/w/$workspace/p/$project). Only bounded here (P-12): the exact format
// (P-28, ^[A-Z][A-Z0-9]{1,5}$) is not validated yet and belongs to project creation (phase 3).
export const projectKeySchema = z.string().min(1).max(16)

// Identifies a project in every project server function input. Loose object: projectMiddleware validates these two
// fields and passes the rest of the input on to the server function's own validator.
export const projectRefSchema = z.looseObject({
  workspace: workspaceSlugSchema,
  project: projectKeySchema,
})

export type ProjectRef = z.infer<typeof projectRefSchema>
