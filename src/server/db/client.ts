import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'

import * as schema from './schema/index.ts'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL is not set')
}

// neon-http: one stateless HTTP request per query, safe to create at module level on Workers.
// No interactive transactions: use db.batch([...]) or a single CTE for atomic writes.
export const db = drizzle({ client: neon(databaseUrl), schema })
