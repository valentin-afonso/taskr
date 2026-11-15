import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import {
  addVersion,
  dropVersion,
  editVersion,
  findVersions,
} from '#/features/versions/server/versions'
import {
  createVersionSchema,
  deleteVersionSchema,
  updateVersionSchema,
} from '#/features/versions/version.schemas'

// Every project member sees the versions; only admins manage them (D-17, BR-051).
export const listVersions = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) => findVersions(context.project))

export type VersionRow = Awaited<ReturnType<typeof listVersions>>[number]

export const createVersion = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(createVersionSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return addVersion(context.project, data.version)
  })

export const updateVersion = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateVersionSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return editVersion(context.project, data.versionId, data.version)
  })

export const deleteVersion = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(deleteVersionSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return dropVersion(context.project, data.versionId)
  })
