import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { DateTime } from '#/components/date-time'
import { FormError } from '#/components/form-error'
import { Markdown } from '#/components/markdown'
import { MarkdownEditor } from '#/components/markdown-editor'
import { Button } from '#/components/ui/button'
import { can, type ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { type CommentRow, createComment, deleteComment } from '#/features/tasks/comment.functions'
import { CommentsSkeleton } from '#/features/tasks/components/task-skeletons'
import { commentsQuery, taskKeys } from '#/features/tasks/task.queries'
import { maxCommentsPerTask } from '#/features/tasks/task.rules'
import { commentBodySchema } from '#/features/tasks/task.schemas'
import { isFailure } from '#/lib/action-result'
import { useDelayedLoading } from '#/lib/use-delayed-loading'
import { genericError, useQueryAction } from '#/lib/use-query-action'

// An expected failure (limit reached, task deleted): its message is shown as is.
class ActionFailure extends Error {}

type ShownComment = CommentRow & { sending?: boolean }

// The "small chat" of a task (D-18): optimistic send, refreshed every ~5 s while open. Comments cannot be edited
// (O-16 → D-52); one's own can be deleted, and an admin can delete any (D-17).
export function CommentThread({
  projectRef,
  taskId,
  myRole,
  myName,
}: {
  projectRef: ProjectRef
  taskId: string
  myRole: ProjectRole
  myName: string
}) {
  const queryClient = useQueryClient()
  const query = commentsQuery(projectRef, taskId)
  const { data: comments, isPending, isError } = useQuery(query)
  // The comments load once the task is shown: nothing for a fast load, a skeleton for a slow one (2026-11-17).
  const slow = useDelayedLoading(isPending)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const remove = useQueryAction()

  const send = useMutation({
    mutationFn: async (body: string) => {
      const result = await createComment({ data: { ...projectRef, taskId, body } })
      if (isFailure(result)) throw new ActionFailure(result.error)
      return result
    },
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: query.queryKey })
      const previous = queryClient.getQueryData(query.queryKey)
      const optimistic: ShownComment = {
        id: `sending-${crypto.randomUUID()}`,
        body,
        authorId: null,
        authorName: myName,
        createdAt: new Date(),
        mine: true,
        sending: true,
      }
      queryClient.setQueryData(query.queryKey, (old) => [...(old ?? []), optimistic])
      return { previous }
    },
    onError: (err, body, context) => {
      queryClient.setQueryData(query.queryKey, context?.previous)
      setDraft(body)
      setError(err instanceof ActionFailure ? err.message : genericError)
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: query.queryKey }),
        // The history shows the `commented` event.
        queryClient.invalidateQueries({ queryKey: taskKeys.all(projectRef) }),
      ]),
  })

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = commentBodySchema.safeParse(draft)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the comment.')
      return
    }
    setError(null)
    setDraft('')
    send.mutate(parsed.data)
  }

  const shown: ShownComment[] = comments ?? []
  const canDeleteAny = can(myRole, 'comment.delete.any')

  return (
    <div className="flex flex-col gap-4">
      {slow ? <CommentsSkeleton /> : null}
      {isError ? <p className="text-sm text-destructive">Comments could not be loaded.</p> : null}
      {slow ? null : shown.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {shown.map((c) => (
            <li key={c.id} className={`rounded-md border p-3 ${c.sending ? 'opacity-60' : ''}`}>
              <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {c.authorName ?? 'Deleted user'}
                </span>
                {c.sending ? <span>Sending…</span> : <DateTime value={c.createdAt} />}
                {!c.sending && (c.mine || canDeleteAny) ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto size-6"
                    disabled={remove.pending}
                    onClick={() =>
                      remove.run(
                        () => deleteComment({ data: { ...projectRef, commentId: c.id } }),
                        [query.queryKey],
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                    <span className="sr-only">Delete comment</span>
                  </Button>
                ) : null}
              </div>
              <Markdown>{c.body}</Markdown>
            </li>
          ))}
        </ol>
      ) : !isPending ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : null}
      <FormError message={remove.error} />
      {shown.length < maxCommentsPerTask ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-2">
          <MarkdownEditor
            label="Comment"
            value={draft}
            onChange={setDraft}
            maxLength={5000}
            placeholder="Write a comment (Markdown)"
            rows={3}
          />
          <FormError message={error} />
          <div>
            <Button type="submit" size="sm">
              Comment
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          This task reached the limit of {maxCommentsPerTask} comments.
        </p>
      )}
    </div>
  )
}
