import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import {
  publicChangelogRefSchema,
  setChangelogPublicSchema,
} from '#/features/changelog/changelog.schemas'
import {
  findChangelog,
  findPublicChangelog,
  saveChangelogVisibility,
} from '#/features/changelog/server/changelog'
import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'

// Every project member reads the changelog (F-19).
export const getChangelog = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) => findChangelog(context.project))

export type Changelog = Awaited<ReturnType<typeof getChangelog>>
export type ChangelogVersion = Changelog['released'][number]['version']
export type ChangelogTask = Changelog['released'][number]['sections'][number]['tasks'][number]

// Public: no session. 404 when the project does not exist or its changelog is private (D-15).
export const getPublicChangelog = createServerFn({ method: 'GET' })
  .validator(publicChangelogRefSchema)
  .handler(async ({ data }) => {
    const changelog = await findPublicChangelog(data.workspace, data.project)
    if (!changelog) throw notFound()
    return changelog
  })

export type PublicChangelog = Awaited<ReturnType<typeof getPublicChangelog>>

export const setChangelogPublic = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(setChangelogPublicSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'project.settings')
    return saveChangelogVisibility(context.project, data.isPublic)
  })
