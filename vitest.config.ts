import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: unit tests run in Node, without the Cloudflare / TanStack Start plugins.
// Integration tests (*.int.test.ts) need a database: see vitest.integration.config.ts.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['src/**/*.int.test.{ts,tsx}', '**/node_modules/**'],
    environment: 'node',
    passWithNoTests: true,
  },
})
