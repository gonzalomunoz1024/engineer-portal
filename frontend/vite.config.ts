import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // React, the router, JSONata and the markdown renderer are all needed by the reader itself.
  build: { chunkSizeWarningLimit: 600 },
  server: {
    port: 3000,
    proxy: {
      '/v1': { target: 'http://localhost:8080', changeOrigin: true },
      '/mock': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
})
