import { AuthShell } from '#/features/auth/components/auth-shell'
import { EndDemoButton } from '#/features/demo/components/end-demo-button'

// A demo visitor without a workspace (they deleted their sandbox from its settings): they cannot create one
// (D-62), so the onboarding offers to end the demo, which also lets them start a new one from the home page.
export function DemoGonePage() {
  return (
    <AuthShell
      title="Your demo workspace is gone"
      description="Demo visitors cannot create workspaces. End this demo, then start a new one from the home page."
    >
      <div className="flex justify-center">
        <EndDemoButton />
      </div>
    </AuthShell>
  )
}
