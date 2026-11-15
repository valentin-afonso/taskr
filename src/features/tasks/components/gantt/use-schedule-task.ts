import { type QueryKey, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { toast } from '#/components/toast'
import type { ProjectRef } from '#/features/projects/project.schemas'
import type { GanttDates } from '#/features/tasks/gantt.rules'
import { type Gantt, updateTask } from '#/features/tasks/task.functions'
import { taskKeys } from '#/features/tasks/task.queries'
import { isFailure } from '#/lib/action-result'
import { genericError } from '#/lib/use-query-action'

// An expected refusal of the server (locked task, start after due…), with its user-facing message.
class ScheduleRefused extends Error {}

type Variables = {
  taskId: string
  changes: Partial<GanttDates>
  previous: [QueryKey, Gantt | undefined][]
}

// New dates from the Gantt (drag or keyboard), with an optimistic update, like a board move (D-54): the bar is
// placed in the cached Gantts in the event handler, then the server saves the dates through updateTask (history
// events, lock D-45, start ≤ due D-60). On failure the Gantts go back and the reason is shown in a toast.
export function useScheduleTask(projectRef: ProjectRef) {
  const queryClient = useQueryClient()
  const mutationKey = [...taskKeys.gantts(projectRef), 'schedule']
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: async ({ taskId, changes }: Variables) => {
      const result = await updateTask({ data: { ...projectRef, taskId, changes } })
      if (isFailure(result)) throw new ScheduleRefused(result.error)
    },
    onError: (error, { previous }) => {
      for (const [key, data] of previous) queryClient.setQueryData(key, data)
      toast(error instanceof ScheduleRefused ? error.message : genericError)
    },
    // After the last of several quick changes only (see useMoveTask). Every task query is refreshed: the detail
    // and its history show the new dates too.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) === 1) {
        return queryClient.invalidateQueries({ queryKey: taskKeys.all(projectRef) })
      }
    },
  })

  return useCallback(
    (taskId: string, changes: Partial<GanttDates>) => {
      const queryKey = taskKeys.gantts(projectRef)
      void queryClient.cancelQueries({ queryKey }, { revert: false })
      const previous = queryClient.getQueriesData<Gantt>({ queryKey })
      queryClient.setQueriesData<Gantt>({ queryKey }, (gantt) =>
        gantt
          ? {
              ...gantt,
              tasks: gantt.tasks.map((t) => (t.id === taskId ? { ...t, ...changes } : t)),
            }
          : gantt,
      )
      mutate({ taskId, changes, previous })
    },
    [mutate, projectRef, queryClient],
  )
}
