// Project server function middleware (D-25, `requireProject`): resolves the session, the project and the effective
// role in one query, answers 404 without access, and puts the project context in `context.project`.
// Server functions then check the action itself with assertCan(context.project.role, '<action>').
//
// Isomorphic like every middleware: it must not live in a server/ folder (D-40).
import { notFound } from '@tanstack/react-router'
import { createMiddleware } from '@tanstack/react-start'

import { authMiddleware } from '#/features/auth/auth.middleware'
import { projectRefSchema } from '#/features/projects/project.schemas'
import { resolveProjectAccess } from '#/features/projects/server/project-access'

export const projectMiddleware = createMiddleware({ type: 'function' })
  .middleware([authMiddleware])
  .validator(projectRefSchema)
  .server(async ({ next, data, context }) => {
    const project = await resolveProjectAccess({
      userId: context.session.user.id,
      workspaceSlug: data.workspace,
      projectKey: data.project,
    })
    if (!project) throw notFound()
    return next({ context: { project } })
  })
