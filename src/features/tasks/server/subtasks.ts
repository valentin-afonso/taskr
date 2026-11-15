// Sub-tasks: checklist items of a task (D-06). Every write is conditioned on the task being editable (D-45) in the
// statement itself. No history event: `subtask_changed` (P-08) is not validated (D-52). Server only.
import { and, desc, eq, sql } from 'drizzle-orm'
import { generateKeyBetween } from 'fractional-indexing'

import type { ProjectContext } from '#/features/projects/server/project-access'
import { lockedTaskMessage, maxSubtasksPerTask } from '#/features/tasks/task.rules'
import type { UpdateSubtaskInput } from '#/features/tasks/task.schemas'
import { fail } from '#/lib/action-result'
import { db } from '#/server/db/client'
import { subtask } from '#/server/db/schema'

import { editableTask, liveTask } from './task-guards'

// Explains why a guarded write changed nothing.
async function refusal(ctx: ProjectContext, taskId: string) {
  const { rows } = await db.execute<{ live: boolean }>(
    sql`select ${liveTask(ctx.projectId, taskId)} as live`,
  )
  return rows[0]?.live
    ? fail(lockedTaskMessage)
    : fail('This task no longer exists. Reload the page.')
}

// New items go to the end. The count limit (O-28 → D-52) is part of the INSERT … SELECT.
export async function addSubtask(ctx: ProjectContext, taskId: string, title: string) {
  const [last] = await db
    .select({ position: subtask.position })
    .from(subtask)
    .where(eq(subtask.taskId, taskId))
    .orderBy(desc(subtask.position))
    .limit(1)
  const position = generateKeyBetween(last?.position ?? null, null)

  const result = await db.execute(sql`
    insert into ${subtask} (task_id, title, position)
    select ${taskId}::uuid, ${title}, ${position}
    where ${editableTask(ctx.projectId, taskId)}
      and (select count(*) from ${subtask} where task_id = ${taskId}::uuid) < ${maxSubtasksPerTask}
    returning id
  `)
  if (result.rows.length > 0) return { ok: true as const }

  if ((await db.$count(subtask, eq(subtask.taskId, taskId))) >= maxSubtasksPerTask) {
    return fail(`A task can have at most ${maxSubtasksPerTask} sub-tasks.`)
  }
  return refusal(ctx, taskId)
}

export async function editSubtask(ctx: ProjectContext, input: UpdateSubtaskInput) {
  if (input.title === undefined && input.done === undefined) return { ok: true as const }
  const updated = await db
    .update(subtask)
    .set({ title: input.title, done: input.done })
    .where(
      and(
        eq(subtask.id, input.subtaskId),
        eq(subtask.taskId, input.taskId),
        editableTask(ctx.projectId, input.taskId),
      ),
    )
    .returning({ id: subtask.id })
  return updated.length > 0 ? { ok: true as const } : refusal(ctx, input.taskId)
}

export async function dropSubtask(ctx: ProjectContext, taskId: string, subtaskId: string) {
  const deleted = await db
    .delete(subtask)
    .where(
      and(
        eq(subtask.id, subtaskId),
        eq(subtask.taskId, taskId),
        editableTask(ctx.projectId, taskId),
      ),
    )
    .returning({ id: subtask.id })
  return deleted.length > 0 ? { ok: true as const } : refusal(ctx, taskId)
}
