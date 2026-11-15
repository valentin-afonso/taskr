import { createServerFn } from '@tanstack/react-start'

import { startDemoSchema } from '#/features/demo/demo.schemas'
import { startDemo as startDemoSandbox } from '#/features/demo/server/start-demo'

// Public (no auth middleware): creates the visitor. Turnstile is checked inside (D-30).
export const startDemo = createServerFn({ method: 'POST' })
  .validator(startDemoSchema)
  .handler(({ data }) => startDemoSandbox(data.captchaToken))
