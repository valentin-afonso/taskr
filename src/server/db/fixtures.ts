// Test data for integration tests (*.int.test.ts) on the Neon `dev` branch. Everything created here is tracked
// and removed by cleanup(): deleting the workspaces cascades to their projects and content, then the users go.
import { inArray } from 'drizzle-orm'

import { db } from './client.ts'
import {
  member,
  organization,
  project,
  projectMember,
  task,
  taskEvent,
  taskStatus,
  user,
  version,
} from './schema/index.ts'

type WorkspaceRole = 'owner' | 'admin' | 'member'

export function createFixtures() {
  const run = crypto.randomUUID().slice(0, 8)
  const userIds: string[] = []
  const workspaceIds: string[] = []
  let counter = 0

  return {
    run,

    async user(label: string) {
      const id = crypto.randomUUID()
      counter += 1
      await db.insert(user).values({
        id,
        name: `itest ${label}`,
        email: `itest-${run}-${counter}-${label}@example.test`,
      })
      userIds.push(id)
      return id
    },

    async workspace(label: string) {
      const id = crypto.randomUUID()
      const slug = `itest-${run}-${label}`
      await db.insert(organization).values({ id, name: `itest ${label}`, slug })
      workspaceIds.push(id)
      return { id, slug }
    },

    async member(workspaceId: string, userId: string, role: WorkspaceRole) {
      const id = crypto.randomUUID()
      await db.insert(member).values({ id, organizationId: workspaceId, userId, role })
      return id
    },

    async project(workspaceId: string, key: string) {
      const [row] = await db
        .insert(project)
        .values({ workspaceId, key, name: `itest ${key}` })
        .returning({ id: project.id })
      return row.id
    },

    async projectMember(projectId: string, memberId: string, role: 'admin' | 'member') {
      await db.insert(projectMember).values({ projectId, memberId, role })
    },

    async status(projectId: string, category: 'todo' | 'in_progress' | 'done' = 'todo') {
      const [row] = await db
        .insert(taskStatus)
        .values({
          projectId,
          name: `${category}-${crypto.randomUUID()}`,
          color: 'gray',
          category,
          position: 'a0',
        })
        .returning({ id: taskStatus.id })
      return row.id
    },

    async version(projectId: string, name: string, status: 'planned' | 'released' = 'planned') {
      const [major, minor, patch] = name.split('.').map(Number)
      const [row] = await db
        .insert(version)
        .values({
          projectId,
          major,
          minor,
          patch,
          status,
          releasedAt: status === 'released' ? new Date() : null,
        })
        .returning({ id: version.id })
      return row.id
    },

    async task(
      projectId: string,
      statusId: string,
      fields: {
        assigneeId?: string
        versionId?: string
        position?: string
        dueDate?: string
        deletedAt?: Date
        type?: (typeof task.$inferInsert)['type']
      } = {},
    ) {
      counter += 1
      const [row] = await db
        .insert(task)
        .values({
          projectId,
          statusId,
          number: counter,
          title: `itest task ${counter}`,
          type: 'feat',
          position: 'a0',
          ...fields,
        })
        .returning({ id: task.id })
      return row.id
    },

    // A journal event, possibly backdated (grids and velocity read task_event, D-16).
    async event(
      projectId: string,
      taskId: string,
      type: (typeof taskEvent.$inferInsert)['type'],
      fields: { actorId?: string | null; creditedUserId?: string; createdAt?: Date } = {},
    ) {
      await db.insert(taskEvent).values({ projectId, taskId, type, ...fields })
    },

    async cleanup() {
      if (workspaceIds.length > 0) {
        await db.delete(organization).where(inArray(organization.id, workspaceIds))
      }
      if (userIds.length > 0) {
        await db.delete(user).where(inArray(user.id, userIds))
      }
    },
  }
}
