import { InvitationsCard } from '#/features/workspaces/components/invitations-card'
import { MembersCard } from '#/features/workspaces/components/members-card'
import type { WorkspaceDetails } from '#/features/workspaces/workspace.functions'
import { canManageWorkspace } from '#/features/workspaces/workspace.rules'

export function WorkspaceSettingsPage({ workspace }: { workspace: WorkspaceDetails }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <MembersCard members={workspace.members} />
      {canManageWorkspace(workspace.myRole) ? (
        <InvitationsCard workspaceId={workspace.id} invitations={workspace.invitations} />
      ) : null}
    </div>
  )
}
