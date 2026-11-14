import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { APIError } from 'better-auth/api'
import { z } from 'zod'

import { auth } from '#/lib/auth'
import { authMiddleware, readSession } from '#/lib/session'
import { workspaceSlugSchema } from '#/lib/workspace'

// Public: only says who is signed in (used by route guards and the landing page).
export const getCurrentUser = createServerFn({ method: 'GET' }).handler(async () => {
  const session = await readSession()
  if (!session) return null
  const { id, name, email } = session.user
  return { id, name, email }
})

// Public: the Turnstile site key is a public value, read per request (Worker env).
export const getTurnstileSiteKey = createServerFn({ method: 'GET' }).handler(
  async () => process.env.TURNSTILE_SITE_KEY ?? '',
)

export const listMyWorkspaces = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    const workspaces = await auth.api.listOrganizations({ headers: getRequestHeaders() })
    return workspaces
      .map(({ id, name, slug }) => ({ id, name, slug }))
      .sort((a, b) => a.name.localeCompare(b.name))
  })

// Invitation page. Better Auth only shows an invitation to the account whose email it was sent to.
export const getInvitationDetails = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ id: z.string().min(1).max(128) }))
  .handler(async ({ data }) => {
    try {
      const invitation = await auth.api.getInvitation({
        headers: getRequestHeaders(),
        query: { id: data.id },
      })
      return {
        status: 'ok' as const,
        workspaceName: invitation.organizationName,
        workspaceSlug: invitation.organizationSlug,
        role: invitation.role ?? 'member',
        inviterEmail: invitation.inviterEmail,
      }
    } catch (error) {
      if (error instanceof APIError && error.statusCode === 403) {
        return { status: 'wrong-recipient' as const }
      }
      return { status: 'invalid' as const }
    }
  })

// The workspace comes from the URL (/w/$workspace, D-29). A workspace that does not exist and one the user
// is not a member of both answer 404, so the page does not reveal which slugs exist.
export const getWorkspace = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(z.object({ slug: workspaceSlugSchema }))
  .handler(async ({ data, context }) => {
    const workspace = await auth.api
      .getFullOrganization({
        headers: getRequestHeaders(),
        query: { organizationSlug: data.slug },
      })
      .catch(() => null)
    if (!workspace) throw notFound()

    const me = workspace.members.find((m) => m.userId === context.session.user.id)
    if (!me) throw notFound()

    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      myRole: me.role,
      members: workspace.members
        .map((m) => ({
          id: m.id,
          userId: m.userId,
          role: m.role,
          name: m.user.name,
          email: m.user.email,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      // Better Auth only returns invitations to members allowed to see them (owner / admin).
      invitations: workspace.invitations
        .filter((i) => i.status === 'pending' && new Date(i.expiresAt) > new Date())
        .map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expiresAt })),
    }
  })
