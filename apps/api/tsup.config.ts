import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  clean: true,
  outDir: 'dist',
  // Domain is a source-only workspace package — bundle it so the deployed
  // artifact doesn't need to resolve TS at runtime.
  noExternal: ['@fde/domain'],
})