import { createIsomorphicFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'

// Expanded or collapsed state of the app sidebar (2026-11-17). Kept in a cookie so that the server renders the page
// in the right state: no jump at load. Written by the browser only; a missing or unknown value means expanded.
export const sidebarCookieName = 'sidebar_state'
const maxAge = 60 * 60 * 24 * 365

export const readSidebarOpen = createIsomorphicFn()
  .server(() => getCookie(sidebarCookieName) !== 'false')
  .client(() => !document.cookie.split('; ').includes(`${sidebarCookieName}=false`))

export function writeSidebarOpen(open: boolean) {
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not available in every supported browser.
  document.cookie = `${sidebarCookieName}=${open}; path=/; max-age=${maxAge}; samesite=lax`
}
