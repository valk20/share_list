import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Where the backend runs during `npm run dev`.
  // - backend started with docker compose:  http://localhost:4000 (API_PORT, default)
  // - backend started with node directly:   set VITE_API_PROXY_TARGET=http://localhost:<PORT>
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:4000'

  return {
    plugins: [react()],
    server: {
      // The dev proxy: the browser calls http://localhost:5173/api/v1/... (same origin,
      // so no CORS issues) and Vite forwards the request to the backend.
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
