// Profile schemas, shared by the profile route (search params), the time zone form and the server functions.
import { z } from 'zod'

import { isTimeZone } from '#/features/activity/activity.rules'
import { projectKeySchema } from '#/features/projects/project.schemas'
import { userIdSchema } from '#/features/tasks/task.schemas'
import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

// IANA name (Europe/Paris). The server also checks that Postgres knows it before saving it.
export const timeZoneSchema = z.string().min(1).max(64).refine(isTimeZone, 'Unknown time zone')

export const updateTimeZoneSchema = z.object({
  timeZone: timeZoneSchema,
  // The browser's detection only fills an empty value: it never overrides a time zone chosen by hand (D-23).
  onlyIfUnset: z.boolean().default(false),
})

// Grid filter in the URL (BR-163): /u/$userId?workspace=acme&project=TSK. Invalid values are dropped; a project
// without its workspace is ignored.
export const profileFilterSchema = z.object({
  workspace: workspaceSlugSchema.optional().catch(undefined),
  project: projectKeySchema.optional().catch(undefined),
})

export type ProfileFilter = z.infer<typeof profileFilterSchema>

export const getProfileSchema = profileFilterSchema.extend({ userId: userIdSchema })

export type GetProfileInput = z.infer<typeof getProfileSchema>
