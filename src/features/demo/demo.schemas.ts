// Demo schemas, shared by the client and the server.
import { z } from 'zod'

// A Turnstile token (D-30). Cloudflare documents a maximum of 2048 characters.
export const startDemoSchema = z.object({ captchaToken: z.string().min(1).max(2048) })
