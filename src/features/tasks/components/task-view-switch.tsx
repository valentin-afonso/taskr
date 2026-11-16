import { ChartGantt, Columns3, List } from 'lucide-react'

import { Button } from '#/components/ui/button'
import { type TaskSearch, type TaskView, taskViews } from '#/features/tasks/task.schemas'
import { cn } from '#/lib/utils'

const viewLabels: Record<TaskView, string> = { list: 'List', kanban: 'Board', gantt: 'Gantt' }
const viewIcons: Record<TaskView, typeof List> = { list: List, kanban: Columns3, gantt: ChartGantt }

// The search of /tasks for another view: the list is the default view (no parameter in its URL), the zoom only
// belongs to the Gantt.
export function searchForView(search: TaskSearch, view: TaskView): TaskSearch {
  return {
    ...search,
    view: view === 'list' ? undefined : view,
    zoom: view === 'gantt' ? search.zoom : undefined,
  }
}

// List / Board / Gantt (BR-140), in the page header since 2026-11-17. Icons only on narrow screens.
export function TaskViewSwitch({
  view,
  onChange,
  className,
}: {
  view: TaskView
  onChange: (view: TaskView) => void
  className?: string
}) {
  return (
    <fieldset className={cn('flex rounded-md border bg-sunken p-0.5', className)}>
      <legend className="sr-only">View</legend>
      {taskViews.map((v) => {
        const Icon = viewIcons[v]
        return (
          <Button
            key={v}
            size="sm"
            variant="ghost"
            aria-pressed={view === v}
            className="h-7 rounded-sm text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:outline aria-pressed:outline-1 aria-pressed:outline-border"
            onClick={() => onChange(v)}
          >
            <Icon aria-hidden />
            <span className="sr-only sm:not-sr-only">{viewLabels[v]}</span>
          </Button>
        )
      })}
    </fieldset>
  )
}
