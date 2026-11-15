import { percentDone } from '#/features/stats/stats.rules'
import { cn } from '#/lib/utils'

// Progress of a version (D-28, BR-180, BR-181): done tasks out of its live tasks.
export function VersionProgress({
  done,
  total,
  className,
}: {
  done: number
  total: number
  className?: string
}) {
  if (total === 0) return <span className="text-sm text-muted-foreground">No tasks</span>
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}>
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Tasks done"
        className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"
      >
        <span
          className="block h-full bg-green-500"
          style={{ width: `${percentDone(done, total)}%` }}
        />
      </span>
      {done}/{total} done
    </span>
  )
}
