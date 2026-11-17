import type { ReactNode } from 'react'

import { LoadingRegion, PageSkeleton } from '#/components/loading'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
} from '#/components/ui/sidebar'
import { Skeleton } from '#/components/ui/skeleton'
import { readSidebarOpen } from '#/lib/sidebar-cookie'

// The app shell (AppShell) while its data loads: another workspace, or a profile (2026-11-17). Same sidebar, in its
// saved state (expanded or rail), and same page header, so that nothing moves when the real shell replaces it.
export function AppShellSkeleton({ children = <PageSkeleton /> }: { children?: ReactNode }) {
  return (
    <SidebarProvider defaultOpen={readSidebarOpen()}>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <Skeleton className="h-12 w-full group-data-[collapsible=icon]:size-8" />
        </SidebarHeader>
        <SidebarContent className="gap-2 p-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-8 w-full group-data-[collapsible=icon]:size-8" />
          ))}
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <header className="flex min-h-12 items-center gap-3 border-b px-3 py-2">
          <Skeleton className="size-7" />
          <Skeleton className="h-4 w-48" />
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-8">
          <LoadingRegion label="Loading the page">{children}</LoadingRegion>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
