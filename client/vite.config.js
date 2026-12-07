import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.API_PROXY_TARGET || 'http://localhost:4001'
  return {
    plugins: [react(), tailwind()],
    server: { port: 5174, proxy: {
      '/api': target,
      '/uploads': target,
      '/socket.io': { target, ws: true },
    } },
  }
})
