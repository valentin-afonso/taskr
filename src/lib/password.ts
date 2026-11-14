// Password hashing with PBKDF2-SHA256 through WebCrypto (D-11): native on Workers, so it stays inside the
// CPU budget of the Free plan, where Better Auth's default scrypt does not (H-02).
//
// Stored format (P-17, validated in D-38): `pbkdf2$<iterations>$<salt b64>$<hash b64>`. The iteration count is
// stored with each hash, so ITERATIONS can be raised later without breaking existing accounts.
//
// Trade-off (C-11 / O-23, accepted in D-38): OWASP recommends 600,000 iterations for PBKDF2-SHA256. On the
// Workers Free plan (10 ms of CPU per request, H-01) we use far fewer, calibrated by benchmark (H-03).
// Local measurement (2026-11-14, Node WebCrypto): ~0.4 ms of CPU per 1,000 iterations.

export const PBKDF2_ITERATIONS = 10_000
// Workers' WebCrypto rejects PBKDF2 above 100,000 iterations. Also bounds the work an attacker-controlled
// hash string could trigger.
const MAX_ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BITS = 256
const PREFIX = 'pbkdf2'

const encoder = new TextEncoder()

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    HASH_BITS,
  )
  return new Uint8Array(bits)
}

// Constant-time comparison: the loop always runs over the full length.
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(password, salt, PBKDF2_ITERATIONS)
  return `${PREFIX}$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`
}

export async function verifyPassword({
  hash,
  password,
}: {
  hash: string
  password: string
}): Promise<boolean> {
  const parts = hash.split('$')
  if (parts.length !== 4 || parts[0] !== PREFIX) return false

  const iterations = Number(parts[1])
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) return false

  let salt: Uint8Array<ArrayBuffer>
  let expected: Uint8Array
  try {
    salt = fromBase64(parts[2])
    expected = fromBase64(parts[3])
  } catch {
    return false
  }

  const actual = await derive(password, salt, iterations)
  return timingSafeEqual(actual, expected)
}
