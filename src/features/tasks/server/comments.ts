// Task comments (the "small chat", D-18): Markdown (D-19), not editable (O-16 → D-52), allowed on a locked task
// (D-45). Server only.
import { and, asc, eq, exists, sql } from 'drizzle-orm'

import { can } from '#/features/projects/project.rules'
import type { ProjectContext } from '#/features/projects/server/project-access'
import { maxCommentsPerTask } from '#/features/tasks/task.rules'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { comment, task, taskEvent, user } from '#/server/db/schema'

import { liveTask } from './task-guards'

const gone = () => fail('This task no longer exists. Reload the page.')

// Comments of a live task of the project, oldest first. `mine` lets the UI offer to delete one's own (D-17).
export async function findComments(ctx: ProjectContext, taskId: string) {
  const rows = await db
    .select({
      id: comment.id,
      body: comment.body,
      authorId: comment.authorId,
      authorName: user.name,
      createdAt: comment.createdAt,
    })
    .from(comment)
    .leftJoin(user, eq(user.id, comment.authorId))
    .where(and(eq(comment.taskId, taskId), liveTask(ctx.projectId, taskId)))
    .orderBy(asc(comment.createdAt), asc(comment.id))
    .limit(maxCommentsPerTask)
  return rows.map((r) => ({ ...r, mine: r.authorId === ctx.userId }))
}

// The comment and its `commented` event (D-16) in one atomic batch. The id is generated here so that the event can
// be conditioned on the comment having been inserted (the task still live, under the count limit, O-28 → D-52).
export async function addComment(ctx: ProjectContext, taskId: string, body: string) {
  const id = crypto.randomUUID()
  const [inserted] = await db.batch([
    db.execute(sql`
      insert into ${comment} (id, task_id, author_id, body)
      select ${id}::uuid, ${taskId}::uuid, ${ctx.userId}, ${body}
      where ${liveTask(ctx.projectId, taskId)}
        and (select count(*) from ${comment} where task_id = ${taskId}::uuid) < ${maxCommentsPerTask}
      returning id
    `),
    db.execute(sql`
      insert into ${taskEvent} (project_id, task_id, actor_id, type)
      select ${ctx.projectId}::uuid, ${taskId}::uuid, ${ctx.userId}, 'commented'
      where exists (select 1 from ${comment} where id = ${id}::uuid)
    `),
  ])
  if (inserted.rows.length > 0) return { ok: true as const, id }

  if ((await db.$count(comment, eq(comment.taskId, taskId))) >= maxCommentsPerTask) {
    return fail(`A task can have at most ${maxCommentsPerTask} comments.`)
  }
  return gone()
}

// One's own comment, or anyone's for an admin (D-17, BR-091). The comment must belong to a task of the project.
export async function dropComment(ctx: ProjectContext, commentId: string) {
  const authorOnly = can(ctx.role, 'comment.delete.any')
    ? undefined
    : eq(comment.authorId, ctx.userId)
  const deleted = await db
    .delete(comment)
    .where(
      and(
        eq(comment.id, commentId),
        authorOnly,
        exists(
          db
            .select({ one: sql`1` })
            .from(task)
            .where(and(eq(task.id, comment.taskId), eq(task.projectId, ctx.projectId))),
        ),
      ),
    )
    .returning({ id: comment.id })
  return deleted.length > 0
    ? { ok: true as const }
    : fail('This comment no longer exists, or you cannot delete it. Reload the page.')
}
