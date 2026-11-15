// Changelog of a project (D-13, D-14, D-15): the project's members see released and planned versions, anyone sees
// the released ones when the project made its changelog public. Server only.
import { and, eq, inArray, isNull, type SQL } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

import { buildChangelog, changelogTypes } from '#/features/changelog/changelog.rules'
import type { ProjectContext } from '#/features/projects/server/project-access'
import { db } from '#/server/db/client'
import { organization, project, task, taskStatus, version } from '#/server/db/schema'

// Restricts a query to one project, given the column that holds the project id.
type ProjectScope = (projectId: AnyPgColumn) => SQL

// Project, versions and done tasks in one round trip (a read-only batch). Done = column of category done (D-05),
// live (BR-121), of a changelog type (D-13), in a version (backlog tasks have no place in a changelog, D-01).
async function readChangelog(scope: ProjectScope, includePlanned: boolean) {
  const versionFilter = includePlanned ? undefined : eq(version.status, 'released')
  const [projects, versions, tasks] = await db.batch([
    db
      .select({
        key: project.key,
        name: project.name,
        workspaceName: organization.name,
        changelogPublic: project.changelogPublic,
      })
      .from(project)
      .innerJoin(organization, eq(organization.id, project.workspaceId))
      .where(scope(project.id))
      .limit(1),
    db
      .select({
        id: version.id,
        name: version.name,
        major: version.major,
        minor: version.minor,
        patch: version.patch,
        status: version.status,
        releasedAt: version.releasedAt,
        notes: version.notes,
      })
      .from(version)
      .where(and(scope(version.projectId), versionFilter)),
    db
      .select({
        number: task.number,
        title: task.title,
        type: task.type,
        versionId: task.versionId,
      })
      .from(task)
      .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
      .innerJoin(version, eq(version.id, task.versionId))
      .where(
        and(
          scope(task.projectId),
          isNull(task.deletedAt),
          eq(taskStatus.category, 'done'),
          inArray(task.type, changelogTypes),
          versionFilter,
        ),
      ),
  ])
  const [current] = projects
  if (!current) return null
  return { project: current, ...buildChangelog(versions, tasks) }
}

// Private changelog (F-19): released versions, then "Upcoming" (D-14, BR-123).
export async function findChangelog(ctx: ProjectContext) {
  const changelog = await readChangelog((column) => eq(column, ctx.projectId), true)
  if (!changelog) throw new Error('Project not found after access check')
  return changelog
}

// Public changelog (F-20): only when the switch is on (D-15), and only released versions (D-56). Null otherwise,
// whether the project does not exist or keeps its changelog private: the page answers 404 in both cases.
export async function findPublicChangelog(workspaceSlug: string, projectKey: string) {
  const publicProject = db
    .select({ id: project.id })
    .from(project)
    .innerJoin(organization, eq(organization.id, project.workspaceId))
    .where(
      and(
        eq(organization.slug, workspaceSlug),
        eq(project.key, projectKey),
        eq(project.changelogPublic, true),
      ),
    )
  const changelog = await readChangelog((column) => inArray(column, publicProject), false)
  if (!changelog) return null
  const { project: p, released } = changelog
  return { project: { key: p.key, name: p.name, workspaceName: p.workspaceName }, released }
}

// Project setting (D-15, BR-124): project admins only, checked by the server function.
export async function saveChangelogVisibility(ctx: ProjectContext, isPublic: boolean) {
  await db.update(project).set({ changelogPublic: isPublic }).where(eq(project.id, ctx.projectId))
  return { ok: true as const }
}
