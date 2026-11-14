import { describe, expect, it } from 'vitest'
import { hashPassword, PBKDF2_ITERATIONS, verifyPassword } from './password'

describe('password hashing (PBKDF2)', () => {
  it('produces the versioned format pbkdf2$<iterations>$<salt>$<hash>', async () => {
    const hash = await hashPassword('correct horse battery staple')
    const [prefix, iterations, salt, digest] = hash.split('$')
    expect(prefix).toBe('pbkdf2')
    expect(Number(iterations)).toBe(PBKDF2_ITERATIONS)
    expect(salt).toMatch(/^[A-Za-z0-9+/]+=*$/)
    expect(digest).toMatch(/^[A-Za-z0-9+/]+=*$/)
  })

  it('uses a random salt', async () => {
    const a = await hashPassword('same password')
    const b = await hashPassword('same password')
    expect(a).not.toBe(b)
  })

  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('s3cret-pass')
    await expect(verifyPassword({ hash, password: 's3cret-pass' })).resolves.toBe(true)
    await expect(verifyPassword({ hash, password: 's3cret-pasS' })).resolves.toBe(false)
  })

  it('reads the iteration count from the stored hash', async () => {
    const stored = await hashPassword('older account')
    const [, , salt, digest] = stored.split('$')
    // Same salt and digest with another announced count: derivation differs, so verification fails.
    await expect(
      verifyPassword({
        hash: `pbkdf2$${PBKDF2_ITERATIONS + 1}$${salt}$${digest}`,
        password: 'older account',
      }),
    ).resolves.toBe(false)
  })

  it.each([
    '',
    'not-a-hash',
    'scrypt$1$aa$bb',
    'pbkdf2$abc$aa$bb',
    'pbkdf2$0$aa$bb',
    'pbkdf2$100001$aa$bb',
    'pbkdf2$1000$%%%$bb',
  ])('rejects malformed hash %j without throwing', async (hash) => {
    await expect(verifyPassword({ hash, password: 'x' })).resolves.toBe(false)
  })
})
