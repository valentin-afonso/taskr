import { describe, expect, it } from 'vitest'
import {
  canManageWorkspace,
  parseInvitationId,
  safeRedirect,
  slugify,
  workspaceSlugSchema,
} from './workspace'

describe('slugify', () => {
  it.each([
    ['Acme Corp', 'acme-corp'],
    ['  Équipe Été  ', 'equipe-ete'],
    ['a---b', 'a-b'],
    ['!!!', ''],
  ])('%j → %j', (input, expected) => {
    expect(slugify(input)).toBe(expected)
  })

  it('keeps the result within 48 characters without a trailing hyphen', () => {
    const slug = slugify(`${'a'.repeat(47)} b`)
    expect(slug.length).toBeLessThanOrEqual(48)
    expect(slug.endsWith('-')).toBe(false)
  })
})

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

describe('canManageWorkspace', () => {
  it('allows owner and admin only', () => {
    expect(canManageWorkspace('owner')).toBe(true)
    expect(canManageWorkspace('admin')).toBe(true)
    expect(canManageWorkspace('member')).toBe(false)
    expect(canManageWorkspace('')).toBe(false)
  })
})

describe('parseInvitationId', () => {
  it.each([
    ['https://taskr.example/invite/abc123', 'abc123'],
    ['http://localhost:3000/invite/aB-_9/', 'aB-_9'],
    ['https://taskr.example/invite/abc123?x=1', 'abc123'],
    ['abc123', 'abc123'],
    ['  abc123  ', 'abc123'],
    ['', null],
    ['https://taskr.example/other/abc', null],
    ['../../etc', null],
  ])('%j → %j', (input, expected) => {
    expect(parseInvitationId(input)).toBe(expected)
  })
})

describe('safeRedirect', () => {
  it.each([
    ['/w/acme', '/w/acme'],
    ['/invite/abc?x=1', '/invite/abc?x=1'],
    [undefined, undefined],
    ['', undefined],
    ['https://evil.example', undefined],
    ['//evil.example', undefined],
    ['/\\evil.example', undefined],
    ['w/acme', undefined],
  ])('%j → %j', (input, expected) => {
    expect(safeRedirect(input)).toBe(expected)
  })
})
