import { describe, expect, it } from 'vitest'
import { workspaceSlugSchema } from './workspace.schemas'

describe('workspaceSlugSchema', () => {
  it.each(['acme', 'acme-corp', 'team-42'])('accepts %j', (slug) => {
    expect(workspaceSlugSchema.safeParse(slug).success).toBe(true)
  })

  it.each(['ab', 'Acme', 'acme_corp', '-acme', 'acme-', 'a--b', 'a'.repeat(49)])(
    'rejects %j',
    (slug) => {
      expect(workspaceSlugSchema.safeParse(slug).success).toBe(false)
    },
  )
})
