import { Outlet, useRouterState } from '@tanstack/react-router'
import { useRef } from 'react'

import { TasksPageSkeleton } from '#/features/tasks/components/task-skeletons'
import { type TaskView, taskSearchSchema } from '#/features/tasks/task.schemas'
import { useDelayedLoading } from '#/lib/use-delayed-loading'

// The page of the project, below its header (2026-11-17). The tasks page has no pendingComponent: the router shows
// one whenever the loader of a page is slow, even when only its search changed (a filter, the view, the Sheet), and
// the skeleton would then replace the filters and take the focus. So the layout shows the skeleton of the tasks
// itself, only when arriving on them from another page of the project, with the timing of the router (nothing for
// a fast load, then at least loadingMinMs). A change within the tasks page keeps it on screen, with
// NavigationProgress.
export function ProjectOutlet({ tasksPath }: { tasksPath: string }) {
  const enteringTasks = useRouterState({
    select: (s) =>
      s.status === 'pending' &&
      s.resolvedLocation?.pathname.replace(/\/$/, '') !== tasksPath &&
      s.location.pathname.replace(/\/$/, '') === tasksPath
        ? (taskSearchSchema.safeParse(s.location.search).data?.view ?? 'list')
        : null,
  })
  const slow = useDelayedLoading(enteringTasks !== null)
  // The skeleton may outlast the navigation (the minimum duration): it keeps the view it started with.
  const view = useRef<TaskView>('list')
  if (enteringTasks) view.current = enteringTasks
  return slow ? <TasksPageSkeleton view={view.current} /> : <Outlet />
}
