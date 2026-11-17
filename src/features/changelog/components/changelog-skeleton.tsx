import { LoadingRegion } from '#/components/loading'
import { Skeleton } from '#/components/ui/skeleton'

// Private changelog (ChangelogPage) while it loads slowly (2026-11-17): the intro line, then versions with the
// version on the left and its sections on the right (ChangelogVersions).
export function ChangelogSkeleton() {
  return (
    <LoadingRegion label="Loading the changelog" className="flex flex-col gap-8">
      <Skeleton className="h-3.5 w-80 max-w-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-24" />
        {[0, 1].map((i) => (
          <div
            key={i}
            className="grid gap-4 border-t py-8 first:border-t-0 first:pt-2 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-8"
          >
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <div className="flex flex-col gap-2">
              <Skeleton className="h-3 w-20" />
              {[0, 1, 2, 3].map((j) => (
                <Skeleton key={j} className={j % 2 ? 'h-3.5 w-2/3' : 'h-3.5 w-1/2'} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}
