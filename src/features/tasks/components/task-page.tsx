import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import type { ProjectRole } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { TaskDetail } from '#/features/tasks/components/task-detail'
import { taskOptionsQuery, taskQuery } from '#/features/tasks/task.queries'

// Canonical page of a task, /w/$ws/p/$KEY/tasks/42: a shareable link (D-20, D-47).
export function TaskPage({
  projectRef,
  projectKey,
  myRole,
  myName,
  number,
  onDeleted,
}: {
  projectRef: ProjectRef
  projectKey: string
  myRole: ProjectRole
  myName: string
  number: number
  onDeleted: () => void
}) {
  const { data: options } = useSuspenseQuery(taskOptionsQuery(projectRef))
  const { data: task } = useSuspenseQuery(taskQuery(projectRef, number))

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link to="/w/$workspace/p/$project/tasks" params={projectRef} className="hover:underline">
          Tasks
        </Link>
      </nav>
      <TaskDetail
        projectRef={projectRef}
        projectKey={projectKey}
        myRole={myRole}
        myName={myName}
        task={task}
        options={options}
        onDeleted={onDeleted}
      />
    </div>
  )
}
