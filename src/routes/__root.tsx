import { TanStackDevtools } from '@tanstack/react-devtools'
import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, HeadContent, Link, Scripts } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'

import { NavigationProgress } from '#/components/navigation-progress'
import { RouteAnnouncer, SkipLink } from '#/components/route-announcer'
import { Toaster } from '#/components/toast'

import appCss from '../styles.css?url'

// The router context carries the per-request QueryClient (src/router.tsx): loaders fill it, components read it.
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      // Mobile (2026-11-18): the page goes edge to edge, under the notch and the home indicator, and pads its content
      // back with the safe areas (--safe-* in styles.css). On Android the keyboard shrinks the page, so that what is
      // pinned to the bottom stays above it. Zoom stays allowed (WCAG 1.4.4): the fields are 16 px, which is what
      // prevents the zoom on focus.
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      // Light only (D-66): the browser bar and the status bar take the white of the page header, and the form
      // controls and scrollbars stay light under a dark OS theme.
      { name: 'theme-color', content: '#ffffff' },
      { name: 'color-scheme', content: 'light' },
      // Added to the home screen, it opens without the browser bar (manifest), with a light status bar on iOS.
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: 'Taskr' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      {
        title: 'Taskr',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function NotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="flex min-h-svh flex-col items-center justify-center gap-3 px-4 text-center"
    >
      <h1 className="text-xl font-semibold">Page not found</h1>
      <Link to="/" className="text-sm underline">
        Back to home
      </Link>
    </main>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <SkipLink />
        <NavigationProgress />
        {children}
        <RouteAnnouncer />
        <Toaster />
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
