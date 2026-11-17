import { MutationCache, QueryClient } from '@tanstack/react-query'
import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'

import { myTaskKeys } from '#/features/tasks/task.queries'
import { loadingDelayMs, loadingMinMs } from '#/lib/loading'

import { routeTree } from './routeTree.gen'

export function getRouter() {
  // One QueryClient per router, so per server request: a module-level client would share cached data between
  // users during SSR (P-03).
  const queryClient: QueryClient = new QueryClient({
    // My tasks and their sidebar badge (D-68) span every project of the workspace: any task change, in any view,
    // may change them. Only the queries on screen refetch.
    mutationCache: new MutationCache({
      onSettled: () => queryClient.invalidateQueries({ queryKey: myTaskKeys.all }),
    }),
    defaultOptions: {
      // Server data is refetched when it goes stale; a mutation invalidates what it changes.
      queries: { staleTime: 10_000 },
    },
  })

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: 'intent',
    // Query owns freshness: the router's own preload cache must not short-circuit it.
    defaultPreloadStaleTime: 0,
    // The skeleton of a page (its route's pendingComponent) only replaces the previous page when the load is slow,
    // then stays long enough not to flash (2026-11-17). A fast load keeps the previous page until the new one is
    // ready. The routes without a pendingComponent show only NavigationProgress.
    defaultPendingMs: loadingDelayMs,
    defaultPendingMinMs: loadingMinMs,
  })

  // Dehydrates the queries loaded during SSR and hydrates them on the client; wraps the app in QueryClientProvider.
  setupRouterSsrQueryIntegration({ router, queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
