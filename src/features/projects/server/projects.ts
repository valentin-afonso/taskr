// Projects of a workspace: list, create, update, delete. Server only.
import { and, asc, desc, eq, exists, inArray, sql } from 'drizzle-orm'
import { generateNKeysBetween } from 'fractional-indexing'

import { fillTrend } from '#/features/activity/activity.rules'
import { projectsTrendQuery } from '#/features/activity/server/activity'
import {
  canCreateProject,
  canDeleteProject,
  ForbiddenError,
} from '#/features/projects/project.rules'
import type { CreateProjectInput, UpdateProjectInput } from '#/features/projects/project.schemas'
import type { ProjectAccess, ProjectContext } from '#/features/projects/server/project-access'
import { defaultStatuses } from '#/features/statuses/status.rules'
import type { WorkspaceContext } from '#/features/workspaces/server/workspace-access'
import { canManageWorkspace } from '#/features/workspaces/workspace.rules'
import { fail } from '#/lib/action-result'
import { todayIn } from '#/lib/days'
import { db } from '#/server/db/client'
import { isUniqueViolation } from '#/server/db/errors'
import { project, projectMember, taskStatus, version } from '#/server/db/schema'

// The project's version (O-11 / D-50): its highest released version, null before the first release.
// Built with the query builder so that the outer column stays qualified ("project"."id"): a raw sql`` subquery in a
// single-table select renders a bare "id", which Postgres would resolve to version.id.
const latestRelease = sql<string | null>`(${db
  .select({ name: version.name })
  .from(version)
  .where(and(eq(version.projectId, project.id), eq(version.status, 'released')))
  .orderBy(desc(version.major), desc(version.minor), desc(version.patch))
  .limit(1)})`

// Projects of the workspace the viewer can see. Workspace owner / admin: every project (BR-003). Workspace member:
// projects with a project role (BR-004). Also used by the ⌘K search (D-64).
export function visibleProjectsOf(ws: WorkspaceContext) {
  const visible = canManageWorkspace(ws.role)
    ? undefined
    : exists(
        db
          .select({ one: sql`1` })
          .from(projectMember)
          .where(
            and(eq(projectMember.projectId, project.id), eq(projectMember.memberId, ws.memberId)),
          ),
      )
  return and(eq(project.workspaceId, ws.workspaceId), visible)
}

export function findProjects(ws: WorkspaceContext) {
  return db
    .select({
      id: project.id,
      key: project.key,
      name: project.name,
      description: project.description,
      latestRelease,
    })
    .from(project)
    .where(visibleProjectsOf(ws))
    .orderBy(asc(project.name))
}

// Project list page: the visible projects, each with its activity trend (2026-11-17) in the viewer's time zone
// (D-23). One round trip.
export async function findProjectList(ws: WorkspaceContext, timeZone: string) {
  const today = todayIn(timeZone)
  const [projects, trend] = await db.batch([
    findProjects(ws),
    projectsTrendQuery(
      db.select({ id: project.id }).from(project).where(visibleProjectsOf(ws)),
      timeZone,
      today,
    ),
  ])
  const byProject = new Map<string, { weeksAgo: number; count: number }[]>()
  for (const { projectId, ...row } of trend) {
    byProject.set(projectId, [...(byProject.get(projectId) ?? []), row])
  }
  return projects.map((p) => ({ ...p, activity: fillTrend(byProject.get(p.id) ?? []) }))
}

// Navigation of the app sidebar (2026-11-17): the projects the viewer can see (BR-003, BR-004), each with its
// versions, highest first, without the task counts of findVersions. Two queries, sent together.
export async function findProjectNav(ws: WorkspaceContext) {
  const [projects, versions] = await Promise.all([
    db
      .select({ id: project.id, key: project.key, name: project.name })
      .from(project)
      .where(visibleProjectsOf(ws))
      .orderBy(asc(project.name)),
    db
      .select({
        projectId: version.projectId,
        id: version.id,
        name: version.name,
        major: version.major,
        minor: version.minor,
        patch: version.patch,
        status: version.status,
      })
      .from(version)
      .where(
        inArray(
          version.projectId,
          db.select({ id: project.id }).from(project).where(visibleProjectsOf(ws)),
        ),
      )
      .orderBy(desc(version.major), desc(version.minor), desc(version.patch)),
  ])
  type NavVersion = Omit<(typeof versions)[number], 'projectId'>
  const byProject = new Map<string, NavVersion[]>()
  for (const { projectId, ...v } of versions) {
    byProject.set(projectId, [...(byProject.get(projectId) ?? []), v])
  }
  return projects.map((p) => ({ key: p.key, name: p.name, versions: byProject.get(p.id) ?? [] }))
}

export async function findProjectDetails(ctx: ProjectContext) {
  const [row] = await db
    .select({
      description: project.description,
      latestRelease,
      changelogPublic: project.changelogPublic,
    })
    .from(project)
    .where(eq(project.id, ctx.projectId))
  return row
}

// D-37: workspace owner / admin. The project and its default columns (D-05) are written in one atomic batch;
// the id is generated here so that both statements can use it.
export async function addProject(ws: WorkspaceContext, input: CreateProjectInput) {
  if (!canCreateProject(ws.role)) throw new ForbiddenError('project.create')

  const id = crypto.randomUUID()
  const positions = generateNKeysBetween(null, null, defaultStatuses.length)
  try {
    await db.batch([
      db.insert(project).values({
        id,
        workspaceId: ws.workspaceId,
        key: input.key,
        name: input.name,
        description: input.description,
        createdBy: ws.userId,
      }),
      db
        .insert(taskStatus)
        .values(defaultStatuses.map((s, i) => ({ projectId: id, ...s, position: positions[i] }))),
    ])
  } catch (error) {
    // Only unique index of project: (workspace_id, key) (D-20).
    if (isUniqueViolation(error)) {
      return fail(`The key ${input.key} is already used by another project of this workspace.`)
    }
    throw error
  }
  return { ok: true as const, key: input.key }
}

// Name and description only: the key cannot change (D-50).
export async function editProject(ctx: ProjectContext, input: UpdateProjectInput) {
  await db
    .update(project)
    .set({ name: input.name, description: input.description })
    .where(eq(project.id, ctx.projectId))
  return { ok: true as const }
}

// D-50: workspace owner / admin only. Everything in the project goes with it (cascade, D-22).
export async function dropProject(access: ProjectAccess) {
  if (!canDeleteProject(access.workspaceRole)) throw new ForbiddenError('project.delete')
  await db
    .delete(project)
    .where(and(eq(project.id, access.projectId), eq(project.workspaceId, access.workspaceId)))
  return { ok: true as const }
}
