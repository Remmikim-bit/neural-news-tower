import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// in dev, serve api/quotes.js the way Vercel does in production
const api = (): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api/breaking', async (req, res) => {
      const mod = await server.ssrLoadModule('/api/breaking.js')
      await mod.default(req, res)
    })
    server.middlewares.use('/api/quotes', async (req, res) => {
      const mod = await server.ssrLoadModule('/api/quotes.js')
      req.url = `/api/quotes${req.url ?? ''}`
      await mod.default(req, res)
    })
  },
})

export default defineConfig({
  plugins: [react(), api()],
  build: {
    chunkSizeWarningLimit: 2500,
  },
})
