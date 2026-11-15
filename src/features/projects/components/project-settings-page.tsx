import { PublicChangelogCard } from '#/features/changelog/components/public-changelog-card'
import { DeleteProjectCard } from '#/features/projects/components/delete-project-card'
import { ProjectGeneralCard } from '#/features/projects/components/project-general-card'
import { ProjectMembersCard } from '#/features/projects/components/project-members-card'
import type { ProjectMemberRow, ProjectSummary } from '#/features/projects/project.functions'
import { can } from '#/features/projects/project.rules'
import type { ProjectRef } from '#/features/projects/project.schemas'
import { ColumnsCard } from '#/features/statuses/components/columns-card'
import type { StatusRow } from '#/features/statuses/status.functions'
import { TagsCard } from '#/features/tags/components/tags-card'
import type { TagRow } from '#/features/tags/tag.functions'

// Project admins only (D-17). The server refuses every change from anyone else.
export function ProjectSettingsPage({
  projectRef,
  project,
  members,
  statuses,
  tags,
}: {
  projectRef: ProjectRef
  project: ProjectSummary
  members: ProjectMemberRow[]
  statuses: StatusRow[]
  tags: TagRow[]
}) {
  if (!can(project.myRole, 'project.settings')) {
    return (
      <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        Only project admins can change the settings of this project.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <ProjectGeneralCard projectRef={projectRef} project={project} />
      <PublicChangelogCard projectRef={projectRef} project={project} />
      <ProjectMembersCard projectRef={projectRef} members={members} />
      <ColumnsCard projectRef={projectRef} statuses={statuses} />
      <TagsCard projectRef={projectRef} tags={tags} />
      {project.canDelete ? <DeleteProjectCard projectRef={projectRef} /> : null}
    </div>
  )
}
