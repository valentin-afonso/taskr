import { CardSkeleton, LoadingRegion } from '#/components/loading'
import { Skeleton } from '#/components/ui/skeleton'

// Versions page (VersionsPage) while it loads slowly (2026-11-17): the form card, then the list of versions.
export function VersionsPageSkeleton() {
  return (
    <LoadingRegion label="Loading the versions" className="flex flex-col gap-6">
      <CardSkeleton>
        <Skeleton className="h-9 w-72 max-w-full rounded-md" />
      </CardSkeleton>
      <CardSkeleton>
        <div className="flex flex-col divide-y">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="ml-auto h-8 w-28 rounded-md" />
            </div>
          ))}
        </div>
      </CardSkeleton>
    </LoadingRegion>
  )
}

// Unfinished tasks of a version in the release dialog, while the preview loads.
export function ReleasePreviewSkeleton() {
  return (
    <LoadingRegion label="Loading the unfinished tasks" className="flex flex-col gap-2">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-5 w-full" />
      ))}
    </LoadingRegion>
  )
}
