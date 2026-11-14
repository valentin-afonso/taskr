// Workspace schemas, shared by the client (forms) and the server (server function validators).
import { z } from 'zod'

export const workspaceNameSchema = z.string().trim().min(2).max(64)

// Lowercase letters, digits and single hyphens, 3 to 48 characters. Used in URLs: /w/$workspace.
export const workspaceSlugSchema = z
  .string()
  .min(3)
  .max(48)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, digits and hyphens')
