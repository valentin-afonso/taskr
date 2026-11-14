// Only same-site relative paths are accepted as post-auth redirects (no open redirect).
export function safeRedirect(target: string | undefined): string | undefined {
  if (!target) return undefined
  if (!target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\'))
    return undefined
  return target
}
