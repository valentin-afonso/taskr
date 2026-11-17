import { CardSkeleton, LoadingRegion, PageSkeleton } from '#/components/loading'
import { Skeleton } from '#/components/ui/skeleton'

// Skeletons of the project pages (2026-11-17), shown by the router only when a load is slow (src/router.tsx). Each
// one follows the layout of its page, so that the page takes its place without a jump.

// ProjectHeader: the large name, the key, the tabs.
function ProjectHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline gap-4">
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-4 w-10" />
      </div>
      <div className="flex gap-6 overflow-hidden border-b pb-3">
        {['w-16', 'w-12', 'w-14', 'w-20', 'w-18'].map((width) => (
          <Skeleton key={width} className={`h-4 ${width}`} />
        ))}
      </div>
    </div>
  )
}

// Project layout (/w/$ws/p/$KEY): the header and a page whose shape is not known yet.
export function ProjectLayoutSkeleton() {
  return (
    <LoadingRegion label="Loading the project" className="flex flex-col gap-8">
      <ProjectHeaderSkeleton />
      <PageSkeleton />
    </LoadingRegion>
  )
}

// Workspace home: the projects as cards.
export function ProjectListSkeleton() {
  return (
    <LoadingRegion label="Loading the projects" className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex h-40 flex-col gap-3 rounded-lg border p-4">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="mt-auto h-8 w-full" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}

// Overview: current version, activity grid and statistics on the left; top contributors, about, versions and team on
// the right.
export function ProjectOverviewSkeleton() {
  return (
    <LoadingRegion
      label="Loading the overview"
      className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <CardSkeleton lines={2} />
        <CardSkeleton>
          <Skeleton className="h-28 w-full" />
        </CardSkeleton>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <CardSkeleton lines={3} />
        <CardSkeleton lines={2} />
        <CardSkeleton lines={4} />
        <CardSkeleton lines={3} />
      </div>
    </LoadingRegion>
  )
}

// Settings: one card per section (general, members, columns, tags, deletion).
export function ProjectSettingsSkeleton() {
  return (
    <LoadingRegion label="Loading the settings" className="flex flex-col gap-6">
      <CardSkeleton lines={3} />
      <CardSkeleton lines={4} />
      <CardSkeleton lines={4} />
      <CardSkeleton lines={2} />
    </LoadingRegion>
  )
}
