// Changelog rules (D-13, D-14, BR-120 to BR-124): which tasks appear, under which heading, in which order.
// Pure functions, shared by the client and the server.
import type { TaskType } from '#/features/tasks/task.rules'
import { compareSemver, type Semver } from '#/features/versions/version.rules'

// Fixed mapping, the same for every project (D-13, BR-122). Other types never appear in the changelog.
export const changelogSections = [
  { type: 'feat', title: 'Features' },
  { type: 'fix', title: 'Bug fixes' },
  { type: 'perf', title: 'Performance' },
] as const satisfies readonly { type: TaskType; title: string }[]

export type ChangelogType = (typeof changelogSections)[number]['type']

export const changelogTypes: ChangelogType[] = changelogSections.map((s) => s.type)

export function isChangelogType(type: TaskType): type is ChangelogType {
  return (changelogTypes as TaskType[]).includes(type)
}

type VersionLike = Semver & { id: string; status: 'planned' | 'released' }
type TaskLike = { versionId: string | null; type: TaskType; number: number }

export type ChangelogEntry<V, T> = {
  version: V
  sections: { type: ChangelogType; title: string; tasks: T[] }[]
}

// Groups the done tasks by version and section. The caller passes only done, live tasks (BR-121); this function
// drops the other types (D-13) and the tasks of versions it was not given. Released versions come highest first
// (BR-123); upcoming ones lowest first, so the next release reads first. Empty sections are left out; a version
// without any task is kept (its notes may say something).
export function buildChangelog<V extends VersionLike, T extends TaskLike>(
  versions: V[],
  tasks: T[],
): { released: ChangelogEntry<V, T>[]; upcoming: ChangelogEntry<V, T>[] } {
  const byVersion = new Map<string, T[]>()
  for (const task of tasks) {
    if (!task.versionId || !isChangelogType(task.type)) continue
    const list = byVersion.get(task.versionId) ?? []
    list.push(task)
    byVersion.set(task.versionId, list)
  }

  const entry = (version: V): ChangelogEntry<V, T> => {
    const own = (byVersion.get(version.id) ?? []).sort((a, b) => a.number - b.number)
    return {
      version,
      sections: changelogSections
        .map((s) => ({ ...s, tasks: own.filter((t) => t.type === s.type) }))
        .filter((s) => s.tasks.length > 0),
    }
  }

  const sorted = [...versions].sort(compareSemver)
  return {
    released: sorted
      .filter((v) => v.status === 'released')
      .reverse()
      .map(entry),
    upcoming: sorted.filter((v) => v.status === 'planned').map(entry),
  }
}

// Public URL of a project's changelog (C-06 → D-56).
export function publicChangelogPath(workspace: string, projectKey: string): string {
  return `/changelog/${workspace}/${projectKey}`
}

// Cache of the public changelog (C-05 → D-56, P-16): shared caches keep it 60 s, then serve it stale for up to
// 10 min while they fetch a fresh copy. No purge: a release shows within a minute. Only effective at the edge with a
// custom domain (H-11, O-17); browsers do not store it (no max-age).
export const publicChangelogCacheControl = 'public, s-maxage=60, stale-while-revalidate=600'
