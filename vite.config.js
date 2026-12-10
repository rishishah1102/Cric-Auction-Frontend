import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev only: DEV_API_PROXY=http://localhost:8094 forwards /api and /ws to that
// backend, so the app works from any address (laptop, phone on Wi-Fi) with
// VITE_API_URL=/api/v1 and VITE_WS_URL=/ws, no IPs or CORS lists to keep in sync.
// The proxied requests carry the dev origin the backend's CORS list allows.
const target = process.env.DEV_API_PROXY
const devOrigin = process.env.DEV_PROXY_ORIGIN || 'http://localhost:5180'
const asDevOrigin = (proxy) => {
  proxy.on('proxyReq', (req) => req.setHeader('origin', devOrigin))
  proxy.on('proxyReqWs', (req) => req.setHeader('origin', devOrigin))
}

export default defineConfig({
  plugins: [react()],
  server: {
    // Poll for changes instead of using inotify: the system-wide watch limit is
    // often used up by editors, which made the dev server spam ENOSPC errors.
    // Only the app's own files are watched, so polling stays cheap.
    watch: {
      usePolling: true,
      interval: 300,
      ignored: ['**/node_modules/**', '**/dist/**', '**/.git/**', '**/.claude/**', '**/.superpowers/**', '**/docs/**', '**/scripts/**'],
    },
    proxy: target
      ? {
          '/api': { target, changeOrigin: true, configure: asDevOrigin },
          '/ws': { target, ws: true, changeOrigin: true, configure: asDevOrigin },
        }
      : undefined,
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    sourcemap: false,
    manifest: true,
  },
})
