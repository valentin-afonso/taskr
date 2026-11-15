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
  findProjects,
} from '#/features/projects/server/projects'
import { workspaceMiddleware } from '#/features/workspaces/workspace.middleware'

// Projects of the workspace that the viewer can see (BR-003, BR-004).
export const listProjects = createServerFn({ method: 'GET' })
  .middleware([workspaceMiddleware])
  .handler(({ context }) => findProjects(context.workspace))

export type ProjectListItem = Awaited<ReturnType<typeof listProjects>>[number]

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
