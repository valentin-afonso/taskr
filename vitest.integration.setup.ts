import { config } from 'dotenv'

config({ path: ['.env.local', '.env'], quiet: true })

if (!process.env.DATABASE_URL) {
  throw new Error('Integration tests need DATABASE_URL (Neon `dev` branch) in .env.local')
}
