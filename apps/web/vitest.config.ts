// Vitest config for the web app — unit tests of pure client logic (mappers,
// formatters) run in node (no DOM needed). Not picked up by vite build; the
// app's own vite.config.ts stays authoritative for dev/build.
import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})