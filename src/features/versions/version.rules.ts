// Version rules: semver without pre-release (D-14, D-46), numeric sort, latest release (O-11 / D-50).
// Pure functions, shared by the client and the server.

export type Semver = { major: number; minor: number; patch: number }

// MAJOR.MINOR.PATCH, no leading zeros, at most 9 digits per part (fits a Postgres integer).
export const semverPattern = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/

export function parseSemver(value: string): Semver | null {
  const match = value.trim().match(semverPattern)
  if (!match) return null
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) }
}

export function formatSemver(v: Semver): string {
  return `${v.major}.${v.minor}.${v.patch}`
}

// Numeric, not lexical: 1.10.0 > 1.9.0 (D-14).
export function compareSemver(a: Semver, b: Semver): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch
}

type VersionLike = Semver & { status: 'planned' | 'released' }

export function sortVersionsDesc<T extends Semver>(versions: T[]): T[] {
  return [...versions].sort((a, b) => compareSemver(b, a))
}

// Version shown as the project's version (O-11 / D-50): the highest released one.
export function latestRelease<T extends VersionLike>(versions: T[]): T | null {
  return sortVersionsDesc(versions.filter((v) => v.status === 'released'))[0] ?? null
}

// "Current version" of the progress bar (D-28): the next planned one, i.e. the lowest planned version.
export function nextPlanned<T extends VersionLike>(versions: T[]): T | null {
  return sortVersionsDesc(versions.filter((v) => v.status === 'planned')).at(-1) ?? null
}

// Pre-fills the "new version" field: next minor after the highest version, or 0.1.0 for the first one.
export function suggestNextVersion(versions: Semver[]): string {
  const highest = sortVersionsDesc(versions)[0]
  if (!highest) return '0.1.0'
  return formatSemver({ major: highest.major, minor: highest.minor + 1, patch: 0 })
}
