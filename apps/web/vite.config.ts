import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-vite-plugin'

export default defineConfig({
  plugins: [TanStackRouterVite(), react(), tailwindcss()],
  resolve: {
    alias: { '@': new URL('./src', import.meta.url).pathname },
  },
  server: {
    // Slice ②: proxy API calls to the local Hono dev server (`pnpm api`).
    // On Vercel the same-origin /api is served by the function directly.
    proxy: { '/api': 'http://localhost:8787' },
  },
})