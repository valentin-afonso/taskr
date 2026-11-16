// Command palette schemas, shared by the client and the server.
import { z } from 'zod'

// Search of the palette (D-64): tasks of the workspace's visible projects. The workspace slug is validated by
// workspaceMiddleware.
export const searchQuerySchema = z.string().trim().min(1).max(100)

export const searchTasksSchema = z.object({ q: searchQuerySchema })

// At most this many tasks in the palette: it is a jump list, not a result page.
export const searchResultLimit = 20
