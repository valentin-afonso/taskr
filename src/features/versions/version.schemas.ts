// Version schemas, shared by the client (forms) and the server (server function validators).
import { z } from 'zod'

import { parseSemver, type Semver, semverPattern } from '#/features/versions/version.rules'

// "1.2.0" → { major: 1, minor: 2, patch: 0 } (D-14, D-46: no pre-release).
export const semverSchema = z
  .string()
  .trim()
  .regex(semverPattern, 'Use MAJOR.MINOR.PATCH, for example 1.2.0.')
  .transform((value) => parseSemver(value) as Semver)

export const createVersionSchema = z.object({ version: semverSchema })
export const updateVersionSchema = z.object({ versionId: z.uuid(), version: semverSchema })
export const deleteVersionSchema = z.object({ versionId: z.uuid() })
