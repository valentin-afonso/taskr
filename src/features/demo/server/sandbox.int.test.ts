// Demo sandboxes on the Neon `dev` branch (D-62): template, clone_demo_workspace(), cap, deletion with the visitor.
import { and, count, eq, inArray, isNull, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { cloneSandbox, findSandbox } from '#/features/demo/server/sandbox'
import { seedDemoTemplate } from '#/features/demo/server/template'
import { DEMO_TEMPLATE_WORKSPACE_ID, DEMO_VISITOR_ID } from '#/features/demo/server/template-data'
import { db } from '#/server/db/client'
import {
  comment,
  demoSandbox,
  member,
  organization,
  project,
  task,
  taskEvent,
  taskStatus,
  user,
} from '#/server/db/schema'

const run = crypto.randomUUID().slice(0, 8)
const visitorIds: string[] = []

async function visitor(label: string, createdAt = new Date()) {
  const id = `itest-demo-${run}-${label}`
  await db.insert(user).values({
    id,
    name: 'Demo visitor',
    email: `${id}@anonymous.invalid`,
    isAnonymous: true,
    createdAt,
  })
  visitorIds.push(id)
  return id
}

async function workspaceOf(userId: string) {
  const [row] = await db
    .select({ id: demoSandbox.workspaceId })
    .from(demoSandbox)
    .where(eq(demoSandbox.userId, userId))
  return row?.id ?? null
}

async function countIn(workspaceId: string) {
  const projects = db
    .select({ id: project.id })
    .from(project)
    .where(eq(project.workspaceId, workspaceId))
  const [[tasks], [events], [comments]] = await db.batch([
    db.select({ n: count() }).from(task).where(inArray(task.projectId, projects)),
    db.select({ n: count() }).from(taskEvent).where(inArray(taskEvent.projectId, projects)),
    db
      .select({ n: count() })
      .from(comment)
      .innerJoin(task, eq(task.id, comment.taskId))
      .where(inArray(task.projectId, projects)),
  ])
  return { tasks: tasks.n, events: events.n, comments: comments.n }
}

beforeAll(async () => {
  // Writes the template only if the dev branch does not have this generator version yet.
  await seedDemoTemplate()
})

afterAll(async () => {
  if (visitorIds.length > 0) await db.delete(user).where(inArray(user.id, visitorIds))
})

describe('clone_demo_workspace', () => {
  it('copies the whole template for the visitor, with new ids and the visitor in place of the placeholder', async () => {
    const id = await visitor('copy')
    const location = await cloneSandbox(id)
    expect(location.workspace).toMatch(/^demo-[0-9a-f]{12}$/)
    expect(location.project).toBe('ORB')
    expect(await findSandbox(id)).toEqual(location)

    const workspaceId = (await workspaceOf(id)) as string
    expect(await countIn(workspaceId)).toEqual(await countIn(DEMO_TEMPLATE_WORKSPACE_ID))

    // The visitor owns the workspace and has the placeholder's tasks; the placeholder is gone.
    const members = await db
      .select({ userId: member.userId, role: member.role })
      .from(member)
      .where(eq(member.organizationId, workspaceId))
    expect(members).toContainEqual({ userId: id, role: 'owner' })
    expect(members.some((m) => m.userId === DEMO_VISITOR_ID)).toBe(false)
    const [[mine], [placeholder]] = await db.batch([
      db
        .select({ n: count() })
        .from(task)
        .innerJoin(project, eq(project.id, task.projectId))
        .where(and(eq(project.workspaceId, workspaceId), eq(task.assigneeId, id))),
      db
        .select({ n: count() })
        .from(task)
        .innerJoin(project, eq(project.id, task.projectId))
        .where(
          and(
            eq(project.workspaceId, DEMO_TEMPLATE_WORKSPACE_ID),
            eq(task.assigneeId, DEMO_VISITOR_ID),
          ),
        ),
    ])
    expect(mine.n).toBe(placeholder.n)
    expect(mine.n).toBeGreaterThan(0)

    // Every reference stays inside the sandbox: columns of its own projects, ids in the event payloads.
    const [foreignStatus] = await db
      .select({ n: count() })
      .from(task)
      .innerJoin(project, eq(project.id, task.projectId))
      .innerJoin(taskStatus, eq(taskStatus.id, task.statusId))
      .where(
        and(
          eq(project.workspaceId, workspaceId),
          sql`${taskStatus.projectId} <> ${task.projectId}`,
        ),
      )
    expect(foreignStatus.n).toBe(0)
    const [danglingPayload] = await db
      .select({ n: count() })
      .from(taskEvent)
      .innerJoin(project, eq(project.id, taskEvent.projectId))
      .leftJoin(taskStatus, sql`${taskStatus.id}::text = ${taskEvent.payload} ->> 'to'`)
      .where(
        and(
          eq(project.workspaceId, workspaceId),
          sql`${taskEvent.payload} ->> 'field' = 'status'`,
          isNull(taskStatus.id),
        ),
      )
    expect(danglingPayload.n).toBe(0)
  })

  // The validators of the server functions use z.uuid() (RFC 9562 format): a remapped id that fails it makes the
  // object impossible to change from the app (0008_demo_uuid_v4).
  it('gives the copies ids that the server function validators accept', async () => {
    const id = await visitor('uuid')
    await cloneSandbox(id)
    const workspaceId = (await workspaceOf(id)) as string
    const result = await db.execute<{ id: string }>(sql`
      with p as (select id from ${project} where workspace_id = ${workspaceId})
      select id::text from p
      union all select id::text from ${taskStatus} where project_id in (select id from p)
      union all select id::text from version where project_id in (select id from p)
      union all select id::text from tag where project_id in (select id from p)
      union all select id::text from ${task} where project_id in (select id from p)
      union all select s.id::text from subtask s join ${task} t on t.id = s.task_id
        where t.project_id in (select id from p)
      union all select c.id::text from ${comment} c join ${task} t on t.id = c.task_id
        where t.project_id in (select id from p)
    `)
    const ids = result.rows.map((row) => row.id)
    expect(ids.length).toBeGreaterThan(1000)
    expect(ids.filter((value) => !z.uuid().safeParse(value).success)).toEqual([])
  })

  it('shifts the history so that it ends just before now', async () => {
    const id = await visitor('dates')
    await cloneSandbox(id)
    const workspaceId = (await workspaceOf(id)) as string
    const [{ last }] = await db
      .select({ last: sql<Date>`max(${taskEvent.createdAt})`.mapWith((v) => new Date(v)) })
      .from(taskEvent)
      .innerJoin(project, eq(project.id, taskEvent.projectId))
      .where(eq(project.workspaceId, workspaceId))
    const age = Date.now() - last.getTime()
    expect(age).toBeGreaterThan(0)
    // History ends the day before the template's anchor; shifted to now, it ends within the last two days.
    expect(age).toBeLessThan(2 * 86_400_000)
  })

  it('deleting the visitor deletes the sandbox (trigger), whatever deletes them', async () => {
    const id = await visitor('delete')
    await cloneSandbox(id)
    const workspaceId = (await workspaceOf(id)) as string
    await db.delete(user).where(eq(user.id, id))
    const [left] = await db
      .select({ n: count() })
      .from(organization)
      .where(eq(organization.id, workspaceId))
    expect(left.n).toBe(0)
    expect(await countIn(workspaceId)).toEqual({ tasks: 0, events: 0, comments: 0 })
  })

  it('applies the cap (D-30): the oldest sandbox and its visitor go first', async () => {
    const first = await visitor('cap-1')
    await cloneSandbox(first)
    const second = await visitor('cap-2')
    await cloneSandbox(second)

    const [oldest] = await db
      .select({ userId: demoSandbox.userId, workspaceId: demoSandbox.workspaceId })
      .from(demoSandbox)
      .orderBy(demoSandbox.createdAt, demoSandbox.workspaceId)
      .limit(1)
    const [{ n: live }] = await db.select({ n: count() }).from(demoSandbox)

    // A cap equal to the current number of sandboxes: one must go to make room for the new one.
    const third = await visitor('cap-3')
    await db.execute(sql`select * from clone_demo_workspace(${third}, ${live})`)

    const [{ n: after }] = await db.select({ n: count() }).from(demoSandbox)
    expect(after).toBe(live)
    const [gone] = await db.select({ n: count() }).from(user).where(eq(user.id, oldest.userId))
    expect(gone.n).toBe(0)
    expect(await workspaceOf(third)).not.toBeNull()
    expect(await workspaceOf(second)).not.toBeNull()
  })
})
