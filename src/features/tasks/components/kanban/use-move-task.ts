import { type QueryKey, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { toast } from '#/components/toast'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { applyMove, type TaskMove } from '#/features/tasks/kanban.rules'
import { type Board, moveTask } from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { isFailure } from '#/lib/action-result'
import { genericError } from '#/lib/use-query-action'

// An expected refusal of the server (locked task, deleted column…), with its user-facing message.
class MoveRefused extends Error {}

type Variables = { move: TaskMove; previous: [QueryKey, Board | undefined][] }

// Board move with an optimistic update (P-03 → D-52, P-04 → D-54). The card is placed in the cached boards right
// away, in the event handler, so that it does not flash back to its old place; the server then places it for good.
// On failure the boards go back to what they were and the reason is shown in a toast.
export function useMoveTask(projectRef: ProjectRef) {
  const queryClient = useQueryClient()
  const mutationKey = [...taskKeys.boards(projectRef), 'move']
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: async ({ move }: Variables) => {
      const result = await moveTask({ data: { ...projectRef, ...move } })
      if (isFailure(result)) throw new MoveRefused(result.error)
    },
    onError: (error, { previous }) => {
      for (const [key, data] of previous) queryClient.setQueryData(key, data)
      toast(error instanceof MoveRefused ? error.message : genericError)
    },
    // After the last of several quick moves only: an earlier answer would otherwise bring back a board that does
    // not have the later moves yet.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) === 1) {
        return queryClient.invalidateQueries({ queryKey: taskKeys.all(projectRef) })
      }
    },
  })

  return useCallback(
    (move: TaskMove) => {
      const queryKey = taskKeys.boards(projectRef)
      // A board refetch already on its way would overwrite the optimistic state with the old order.
      void queryClient.cancelQueries({ queryKey }, { revert: false })
      const previous = queryClient.getQueriesData<Board>({ queryKey })
      queryClient.setQueriesData<Board>({ queryKey }, (board) =>
        board ? { columns: applyMove(board.columns, move) } : board,
      )
      mutate({ move, previous })
    },
    [mutate, projectRef, queryClient],
  )
}
