// Profile page rules: pure functions shared by the server and the page.
import type { ProfileFilter } from '#/features/profile/profile.schemas'
import { type TaskType, taskTypes } from '#/features/tasks/task.rules'

export type ProjectOption = {
  key: string
  name: string
  workspaceSlug: string
  workspaceName: string
}

export type WorkspaceOption = {
  slug: string
  name: string
  projects: { key: string; name: string }[]
}

// Rows come sorted by workspace then project name.
export function groupByWorkspace(rows: ProjectOption[]): WorkspaceOption[] {
  const groups: WorkspaceOption[] = []
  for (const row of rows) {
    let group = groups.at(-1)
    if (!group || group.slug !== row.workspaceSlug) {
      group = { slug: row.workspaceSlug, name: row.workspaceName, projects: [] }
      groups.push(group)
    }
    group.projects.push({ key: row.key, name: row.name })
  }
  return groups
}

// The filter actually applied: a project needs its workspace (BR-163).
export function normalizeFilter(filter: ProfileFilter): ProfileFilter {
  if (!filter.workspace) return {}
  return filter.project
    ? { workspace: filter.workspace, project: filter.project }
    : { workspace: filter.workspace }
}

// False when the URL names a workspace or project the viewer cannot pick (unknown, or not shared): the page says so
// instead of showing an empty grid as if it were the real one.
export function isKnownFilter(workspaces: WorkspaceOption[], filter: ProfileFilter): boolean {
  if (!filter.workspace) return true
  const workspace = workspaces.find((w) => w.slug === filter.workspace)
  if (!workspace) return false
  return !filter.project || workspace.projects.some((p) => p.key === filter.project)
}

// Value of the filter <select>: "", "acme" or "acme/TSK".
export function filterValue(filter: ProfileFilter): string {
  if (!filter.workspace) return ''
  return filter.project ? `${filter.workspace}/${filter.project}` : filter.workspace
}

export function filterFromValue(value: string): ProfileFilter {
  const [workspace, project] = value.split('/')
  return normalizeFilter({ workspace: workspace || undefined, project: project || undefined })
}

// Completed tasks by type (D-71): every type, in the fixed order of the radar, 0 when absent.
export type TypeCount = { type: TaskType; count: number }

export function fillTypeCounts(rows: { type: TaskType; count: number }[]): TypeCount[] {
  const counts = new Map(rows.map((r) => [r.type, r.count]))
  return taskTypes.map((type) => ({ type, count: counts.get(type) ?? 0 }))
}
