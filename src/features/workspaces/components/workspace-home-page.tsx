import type { WorkspaceDetails } from '#/features/workspaces/workspace.functions'
import { canManageWorkspace } from '#/features/workspaces/workspace.rules'

// Projects list. Projects themselves come with the domain schema (phase 2-3).
export function WorkspaceHomePage({ workspace }: { workspace: WorkspaceDetails }) {
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Projects</h1>
      <div className="rounded-lg border border-dashed bg-background p-10 text-center">
        <p className="font-medium">No projects yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {canManageWorkspace(workspace.myRole)
            ? 'Projects you create in this workspace will show up here.'
            : 'Projects you are added to will show up here.'}
        </p>
      </div>
    </section>
  )
}
