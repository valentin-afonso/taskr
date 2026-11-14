// Shared (client + server) workspace rules.
import { z } from 'zod'

export const workspaceNameSchema = z.string().trim().min(2).max(64)

// Lowercase letters, digits and single hyphens, 3 to 48 characters. Used in URLs: /w/$workspace.
export const workspaceSlugSchema = z
  .string()
  .min(3)
  .max(48)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, digits and hyphens')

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
export function canManageWorkspace(role: string): boolean {
  return role === 'owner' || role === 'admin'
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

// Only same-site relative paths are accepted as post-auth redirects (no open redirect).
export function safeRedirect(target: string | undefined): string | undefined {
  if (!target) return undefined
  if (!target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\'))
    return undefined
  return target
}
