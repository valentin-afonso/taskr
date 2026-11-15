// Changelog schemas, shared by the client and the server.
import { z } from 'zod'

import { projectKeySchema } from '#/features/projects/project.schemas'
import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

// Public changelog, /changelog/$workspace/$project (C-06 → D-56): no session, so no projectMiddleware.
export const publicChangelogRefSchema = z.object({
  workspace: workspaceSlugSchema,
  project: projectKeySchema,
})

// Project setting, off by default (D-15, BR-124).
export const setChangelogPublicSchema = z.object({ isPublic: z.boolean() })
