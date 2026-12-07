import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { router } from './router'
import './index.css'

/*
 * main.tsx mounts the TanStack Router (file-based routes under src/routes/).
 * The app shell + nav live in src/routes/__root.tsx; each route renders a real
 * screen from src/screens/ (Onboarding, Explore, Perfume detail, Scent map,
 * System). Stub data lives in src/data.ts until slice ② wires the API.
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)