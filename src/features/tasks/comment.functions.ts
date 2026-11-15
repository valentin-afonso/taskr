import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import { addComment, dropComment, findComments } from '#/features/tasks/server/comments'
import { addCommentSchema, deleteCommentSchema, taskIdSchema } from '#/features/tasks/task.schemas'

// Polled every few seconds while the task is open (D-18).
export const listComments = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .validator(taskIdSchema)
  .handler(({ context, data }) => findComments(context.project, data.taskId))

export type CommentRow = Awaited<ReturnType<typeof listComments>>[number]

export const createComment = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(addCommentSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'comment.create')
    return addComment(context.project, data.taskId, data.body)
  })

// Own comments for a member, any comment for an admin (D-17): checked in the DELETE itself.
export const deleteComment = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(deleteCommentSchema)
  .handler(({ context, data }) => dropComment(context.project, data.commentId))
