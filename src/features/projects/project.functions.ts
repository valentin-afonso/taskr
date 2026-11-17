import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan, canDeleteProject } from '#/features/projects/project.rules'
import {
  createProjectSchema,
  removeProjectMemberSchema,
  setProjectMemberSchema,
  updateProjectSchema,
} from '#/features/projects/project.schemas'
import {
  dropProjectMember,
  findProjectMembers,
  saveProjectMember,
} from '#/features/projects/server/project-members'
import {
  addProject,
  dropProject,
  editProject,
  findProjectDetails,
  findProjectList,
  findProjectNav,
} from '#/features/projects/server/projects'
import { workspaceMiddleware } from '#/features/workspaces/workspace.middleware'
import { timeZoneOrUtc } from '#/lib/days'

// Projects of the workspace that the viewer can see (BR-003, BR-004), with their activity trend (2026-11-17).
export const listProjects = createServerFn({ method: 'GET' })
  .middleware([workspaceMiddleware])
  .handler(({ context }) =>
    findProjectList(context.workspace, timeZoneOrUtc(context.session.user.timezone)),
  )

export type ProjectListItem = Awaited<ReturnType<typeof listProjects>>[number]

// Sidebar navigation (2026-11-17): the same projects, each with its versions; loaded by the workspace layout, so the
// router.invalidate() of every action refreshes it.
export const listProjectNav = createServerFn({ method: 'GET' })
  .middleware([workspaceMiddleware])
  .handler(({ context }) => findProjectNav(context.workspace))

export type ProjectNavItem = Awaited<ReturnType<typeof listProjectNav>>[number]

export const createProject = createServerFn({ method: 'POST' })
  .middleware([workspaceMiddleware])
  .validator(createProjectSchema)
  .handler(({ context, data }) => addProject(context.workspace, data))

// Project header data and the viewer's rights (the UI derives what to show with can()).
export const getProject = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(async ({ context }) => {
    const { projectId, key, name, role, workspaceRole } = context.project
    const details = await findProjectDetails(context.project)
    return {
      id: projectId,
      key,
      name,
      description: details?.description ?? '',
      latestRelease: details?.latestRelease ?? null,
      changelogPublic: details?.changelogPublic ?? false,
      myRole: role,
      canDelete: canDeleteProject(workspaceRole),
    }
  })

export type ProjectSummary = Awaited<ReturnType<typeof getProject>>

export const updateProject = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateProjectSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'project.settings')
    return editProject(context.project, data)
  })

export const deleteProject = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .handler(({ context }) => dropProject(context.project))

// Visible to every project member (assignee pickers will need it); changes are admin only (D-17).
export const listProjectMembers = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) => findProjectMembers(context.project))

export type ProjectMemberRow = Awaited<ReturnType<typeof listProjectMembers>>[number]

export const setProjectMember = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(setProjectMemberSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'member.manage')
    return saveProjectMember(context.project, data)
  })

export const removeProjectMember = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(removeProjectMemberSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'member.manage')
    return dropProjectMember(context.project, data.memberId)
  })
