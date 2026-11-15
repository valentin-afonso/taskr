// Workspace server function middleware: resolves the membership of the session user in the workspace of the URL,
// answers 404 without it, and puts it in `context.workspace`. Isomorphic: never in a server/ folder (D-40).
import { notFound } from '@tanstack/react-router'
import { createMiddleware } from '@tanstack/react-start'
import { z } from 'zod'

import { authMiddleware } from '#/features/auth/auth.middleware'
import { resolveWorkspaceAccess } from '#/features/workspaces/server/workspace-access'
import { workspaceSlugSchema } from '#/features/workspaces/workspace.schemas'

// Loose object: the rest of the input goes on to the server function's own validator.
export const workspaceRefSchema = z.looseObject({ workspace: workspaceSlugSchema })

export const workspaceMiddleware = createMiddleware({ type: 'function' })
  .middleware([authMiddleware])
  .validator(workspaceRefSchema)
  .server(async ({ next, data, context }) => {
    const workspace = await resolveWorkspaceAccess({
      userId: context.session.user.id,
      workspaceSlug: data.workspace,
    })
    if (!workspace) throw notFound()
    return next({ context: { workspace } })
  })
