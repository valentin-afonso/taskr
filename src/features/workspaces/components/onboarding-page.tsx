import { Link } from '@tanstack/react-router'

import { AuthShell } from '#/features/auth/components/auth-shell'
import { CreateWorkspaceForm } from '#/features/workspaces/components/create-workspace-form'
import { JoinWorkspaceForm } from '#/features/workspaces/components/join-workspace-form'
import type { WorkspaceSummary } from '#/features/workspaces/components/workspace-switcher'

// D-29: after sign-up, create a workspace or join one through an invitation link.
// No personal workspace is created automatically (R-29a).
export function OnboardingPage({ workspaces }: { workspaces: WorkspaceSummary[] }) {
  return (
    <AuthShell
      title="Get started"
      description="Create a workspace for your team, or join one with an invitation link."
      footer={
        workspaces.length > 0 ? (
          <span>
            Your workspaces:{' '}
            {workspaces.map((w, i) => (
              <span key={w.id}>
                {i > 0 ? ', ' : null}
                <Link to="/w/$workspace" params={{ workspace: w.slug }} className="underline">
                  {w.name}
                </Link>
              </span>
            ))}
          </span>
        ) : null
      }
    >
      <div className="flex flex-col gap-8">
        <CreateWorkspaceForm />
        <div className="border-t" />
        <JoinWorkspaceForm />
      </div>
    </AuthShell>
  )
}
