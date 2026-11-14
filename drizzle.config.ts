import { config } from 'dotenv'
import { defineConfig } from 'drizzle-kit'

config({ path: ['.env.local', '.env'] })

export default defineConfig({
  out: './drizzle',
  schema: './src/server/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    // Only `migrate` / `studio` need it; `generate` works without a database.
    url: process.env.DATABASE_URL ?? '',
  },
})
