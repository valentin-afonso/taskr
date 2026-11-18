import { createIsomorphicFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'

// The last workspace the viewer opened (2026-11-18), so that the pages outside a workspace (profile) keep its sidebar:
// its pages and its projects. Written by the browser only; read by the server for the first render. A slug the viewer
// is no longer a member of is ignored by the reader.
export const lastWorkspaceCookieName = 'last_workspace'
const maxAge = 60 * 60 * 24 * 365

export const readLastWorkspace = createIsomorphicFn()
  .server(() => getCookie(lastWorkspaceCookieName))
  .client(() => {
    const prefix = `${lastWorkspaceCookieName}=`
    const entry = document.cookie.split('; ').find((c) => c.startsWith(prefix))
    return entry ? decodeURIComponent(entry.slice(prefix.length)) : undefined
  })

export function writeLastWorkspace(slug: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not available in every supported browser.
  document.cookie = `${lastWorkspaceCookieName}=${encodeURIComponent(slug)}; path=/; max-age=${maxAge}; samesite=lax`
}
