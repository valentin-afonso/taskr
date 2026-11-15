// Workspace rules: pure functions, shared by the client and the server.

export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
}

export type WorkspaceRole = 'owner' | 'admin' | 'member'

// Who can invite (BR-005) and, from phase 3, create projects (O-04 / D-37): owner and admin.
// Workspace roles that manage every project of the workspace (BR-003). SQL filters use the list as is.
export const workspaceManagerRoles = ['owner', 'admin'] as const

export function canManageWorkspace(role: string): boolean {
  return (workspaceManagerRoles as readonly string[]).includes(role)
}

// Roles an invitation can grant. Owner is not offered: Better Auth only lets owners invite owners.
export const invitableRoles = ['member', 'admin'] as const

// Accepts a full invitation URL or a bare invitation id, returns the id.
export function parseInvitationId(input: string): string | null {
  const value = input.trim()
  if (!value) return null
  const match = value.match(/\/invite\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/)
  if (match) return match[1]
  return /^[A-Za-z0-9_-]+$/.test(value) ? value : null
}
