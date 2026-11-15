import { defineConfig } from 'vitest/config'

// Integration tests on the Neon `dev` branch (D-31, D-32): `pnpm test:integration`, DATABASE_URL from .env.local.
// They create their own workspaces and users, then delete them. Never point them at the production branch.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.int.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['./vitest.integration.setup.ts'],
    // One HTTP round trip per query: generous timeouts, files one at a time.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
})
