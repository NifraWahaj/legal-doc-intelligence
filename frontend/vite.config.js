import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
    proxy: {
      '/api': {
        // Backend runs on 8010 to avoid a conflict with another local
        // service on 8000. Keep this in sync with how you launch uvicorn.
        target: 'http://localhost:8010',
        changeOrigin: true,
      },
    },
  },
})
