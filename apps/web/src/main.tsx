import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { router } from './router'
import './index.css'

/*
 * main.tsx mounts the TanStack Router (file-based routes under src/routes/).
 *
 * NOTE: `App.tsx` is deliberately NOT imported here anymore — it stays in the
 * repo untouched as the design-system specimen page (the parallel session owns
 * it). The app shell + nav now live in src/routes/__root.tsx; App.tsx will be
 * folded/removed when the screen work converges.
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)