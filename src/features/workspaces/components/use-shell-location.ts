import { useMatch } from '@tanstack/react-router'

// Where the viewer is, for the app shell (sidebar, workspace switcher, breadcrumb, task view switch). Read from the
// route matches, like the pages themselves, so that the shell and the page change together.
export function useShellLocation() {
  const home = useMatch({ from: '/_authed/w/$workspace/', shouldThrow: false })
  const settings = useMatch({ from: '/_authed/w/$workspace/settings', shouldThrow: false })
  const myTasks = useMatch({ from: '/_authed/w/$workspace/my-tasks', shouldThrow: false })
  const project = useMatch({ from: '/_authed/w/$workspace/p/$project', shouldThrow: false })
  const overview = useMatch({ from: '/_authed/w/$workspace/p/$project/', shouldThrow: false })
  const tasks = useMatch({ from: '/_authed/w/$workspace/p/$project/tasks/', shouldThrow: false })
  const profile = useMatch({ from: '/_authed/u/$userId', shouldThrow: false })
  return {
    // Outside the workspace, though its sidebar is shown (2026-11-18).
    onProfile: profile !== undefined,
    onWorkspaceHome: home !== undefined,
    onWorkspaceSettings: settings !== undefined,
    onMyTasks: myTasks !== undefined,
    onProjectOverview: overview !== undefined,
    projectKey: project?.params.project,
    // Set on the tasks page only: its view and filters.
    tasksSearch: tasks?.search,
  }
}

export type ShellLocation = ReturnType<typeof useShellLocation>
