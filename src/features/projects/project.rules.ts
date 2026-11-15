// Project permissions: pure functions, shared by the client (hide what cannot be done) and the server (refuse it).
// The rights matrix lives here and only here (D-17): docs/specs/functional-spec.md §12.

import { canManageWorkspace } from '#/features/workspaces/workspace.rules'

export type ProjectRole = 'admin' | 'member'

// Effective role on a project = max(workspace role, project role) (D-09, BR-023).
// Workspace owner / admin: admin on every project (BR-003). Workspace member: their project_member role, or no
// access at all without one (BR-004).
export function effectiveProjectRole(
  workspaceRole: string,
  projectRole: ProjectRole | null,
): ProjectRole | null {
  if (canManageWorkspace(workspaceRole)) return 'admin'
  return projectRole
}

export const projectActions = [
  'project.view',
  'task.create',
  'task.update', // edit or move any task (R-17b rejected: not only one's own)
  'task.delete.own',
  'task.delete.any',
  'comment.create',
  'comment.delete.own',
  'comment.delete.any',
  'version.manage', // create, release, unrelease, delete (D-14, BR-051)
  'tag.manage',
  'status.manage', // kanban columns (BR-107)
  'member.manage',
  'project.settings', // includes the public changelog switch (D-15)
] as const

export type ProjectAction = (typeof projectActions)[number]

const memberActions: ReadonlySet<ProjectAction> = new Set<ProjectAction>([
  'project.view',
  'task.create',
  'task.update',
  'task.delete.own',
  'comment.create',
  'comment.delete.own',
])

// Rights matrix (D-17). `null` = no access to the project: nothing is allowed (and the server answers 404).
export function can(role: ProjectRole | null, action: ProjectAction): boolean {
  if (role === 'admin') return true
  if (role === 'member') return memberActions.has(action)
  return false
}

// Deleting a task or a comment: one's own needs `*.delete.own`, anyone else's needs `*.delete.any`.
export function canDelete(
  role: ProjectRole | null,
  kind: 'task' | 'comment',
  isAuthor: boolean,
): boolean {
  return can(role, `${kind}.delete.any`) || (isAuthor && can(role, `${kind}.delete.own`))
}

export class ForbiddenError extends Error {
  constructor(action: string) {
    super(`Forbidden: ${action}`)
    this.name = 'ForbiddenError'
  }
}

// Server functions call this after projectMiddleware (which already answered 404 without access).
export function assertCan(role: ProjectRole | null, action: ProjectAction): void {
  if (!can(role, action)) throw new ForbiddenError(action)
}
