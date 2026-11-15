import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import {
  addVersion,
  dropVersion,
  editVersion,
  editVersionNotes,
  editVersionTargetDate,
  findReleasePreview,
  findVersions,
  releaseVersion as release,
  unreleaseVersion as unrelease,
} from '#/features/versions/server/versions'
import {
  createVersionSchema,
  deleteVersionSchema,
  releasePreviewSchema,
  releaseVersionSchema,
  unreleaseVersionSchema,
  updateVersionNotesSchema,
  updateVersionSchema,
  updateVersionTargetDateSchema,
} from '#/features/versions/version.schemas'

// Every project member sees the versions; only admins manage them, release included (D-17, BR-051).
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

export const updateVersionNotes = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateVersionNotesSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return editVersionNotes(context.project, data.versionId, data.notes)
  })

export const updateVersionTargetDate = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateVersionTargetDateSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return editVersionTargetDate(context.project, data.versionId, data.targetDate)
  })

export const deleteVersion = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(deleteVersionSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return dropVersion(context.project, data.versionId)
  })

// Unfinished tasks listed by the release dialog (D-21). Admin only, like the release itself.
export const getReleasePreview = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .validator(releasePreviewSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return findReleasePreview(context.project, data.versionId)
  })

export type ReleasePreview = Extract<Awaited<ReturnType<typeof getReleasePreview>>, { ok: true }>

export const releaseVersion = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(releaseVersionSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return release(context.project, data)
  })

export const unreleaseVersion = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(unreleaseVersionSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'version.manage')
    return unrelease(context.project, data.versionId)
  })
