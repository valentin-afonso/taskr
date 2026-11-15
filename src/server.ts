// Worker entry (P-15 → D-62). TanStack Start finds it by its name (src/server.ts) and wrangler.jsonc points
// `main` at it: the fetch handler is Start's default one, and `scheduled` runs the hourly Cron Trigger.
import handler from '@tanstack/react-start/server-entry'

import { purgeExpired } from '#/server/cron/purge'

// The two members of the Workers runtime types used here (@cloudflare/workers-types is not installed).
type ScheduledController = { cron: string; scheduledTime: number }
type ExecutionContext = { waitUntil(promise: Promise<unknown>): void }

export default {
  fetch: handler.fetch,
  scheduled(controller: ScheduledController, _env: unknown, ctx: ExecutionContext) {
    ctx.waitUntil(
      purgeExpired().then((result) =>
        console.log(JSON.stringify({ event: 'purge', cron: controller.cron, ...result })),
      ),
    )
  },
}
