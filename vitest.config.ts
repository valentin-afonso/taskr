import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: unit tests run in Node, without the Cloudflare / TanStack Start plugins.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    passWithNoTests: true,
  },
})
