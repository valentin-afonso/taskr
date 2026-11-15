import { createServerFn } from '@tanstack/react-start'

import { projectMiddleware } from '#/features/projects/project.middleware'
import { assertCan } from '#/features/projects/project.rules'
import { addTag, dropTag, editTag, findTags } from '#/features/tags/server/tags'
import { createTagSchema, deleteTagSchema, updateTagSchema } from '#/features/tags/tag.schemas'

// Every project member sees the tags (to tag tasks); only admins manage them (D-17, BR-070).
export const listTags = createServerFn({ method: 'GET' })
  .middleware([projectMiddleware])
  .handler(({ context }) => findTags(context.project))

export type TagRow = Awaited<ReturnType<typeof listTags>>[number]

export const createTag = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(createTagSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'tag.manage')
    return addTag(context.project, data)
  })

export const updateTag = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(updateTagSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'tag.manage')
    return editTag(context.project, data)
  })

export const deleteTag = createServerFn({ method: 'POST' })
  .middleware([projectMiddleware])
  .validator(deleteTagSchema)
  .handler(({ context, data }) => {
    assertCan(context.project.role, 'tag.manage')
    return dropTag(context.project, data.tagId)
  })
