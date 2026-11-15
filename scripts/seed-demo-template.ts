// `pnpm db:seed-template [--force]`: writes the demo template (D-62) to the database of DATABASE_URL.
// Locally: .env.local (Neon `dev` branch). In CI: the deploy job, after the migrations (production branch).
// Skipped when the template is already at the generator's version, unless --force.
import { config } from 'dotenv'

config({ path: ['.env.local', '.env'], quiet: true })

// Imported after dotenv: the database client reads DATABASE_URL when it loads.
const { seedDemoTemplate } = await import('../src/features/demo/server/template.ts')

const result = await seedDemoTemplate({ force: process.argv.includes('--force') })
console.log(
  result.written
    ? `Demo template v${result.version} written: ${result.tasks} tasks, ${result.events} events.`
    : `Demo template already at v${result.version}, nothing to do (use --force to rewrite it).`,
)
