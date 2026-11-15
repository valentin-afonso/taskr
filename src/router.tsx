import { QueryClient } from '@tanstack/react-query'
import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'

import { routeTree } from './routeTree.gen'

export function getRouter() {
  // One QueryClient per router, so per server request: a module-level client would share cached data between
  // users during SSR (P-03).
  const queryClient = new QueryClient({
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
