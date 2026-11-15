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

// Release notes (O-10 → D-56): Markdown (D-19), bounded (D-48).
export const versionNotesMaxLength = 10_000
export const versionNotesSchema = z.string().trim().max(versionNotesMaxLength)

export const updateVersionNotesSchema = z.object({
  versionId: z.uuid(),
  notes: versionNotesSchema,
})

// Milestone of a planned version in the Gantt (P-27 → D-60), YYYY-MM-DD; null removes it.
export const updateVersionTargetDateSchema = z.object({
  versionId: z.uuid(),
  targetDate: z.iso.date().nullable(),
})

export const releasePreviewSchema = z.object({ versionId: z.uuid() })

// D-21: the unfinished tasks go to another planned version (`moveTo`), or to the backlog (null). The notes typed in
// the release dialog are saved with the release.
export const releaseVersionSchema = z
  .object({
    versionId: z.uuid(),
    moveTo: z.uuid().nullable(),
    notes: versionNotesSchema,
  })
  .refine((v) => v.moveTo !== v.versionId, {
    message: 'Choose another version, or the backlog.',
    path: ['moveTo'],
  })

export const unreleaseVersionSchema = z.object({ versionId: z.uuid() })

export type ReleaseVersionInput = z.infer<typeof releaseVersionSchema>
