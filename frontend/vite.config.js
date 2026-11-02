import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, mode }) => {
  // Fail a hosted build instead of publishing a frontend that calls its own static host.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiBase = (process.env.VITE_API_BASE_URL ?? env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
  if (command === 'build' && process.env.VERCEL === '1') {
    let url
    try { url = new URL(apiBase) } catch { /* Validated below. */ }
    if (!url || url.protocol !== 'https:' || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash ||
        ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.hostname.endsWith('.localhost')) {
      throw new Error('Set VITE_API_BASE_URL to the separate backend HTTPS origin, without an /api suffix, before building on Vercel.')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  }
})