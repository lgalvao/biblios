import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { installApi } from './server/api.js'

export default defineConfig({
  plugins: [react(), {
    name: 'biblios-local-api',
    configureServer: installApi,
    configurePreviewServer: installApi
  }],
  server: { host: 'localhost', port: 3000, cors: false },
  preview: { host: 'localhost', cors: false },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('scheduler') || id.includes('prop-types')) {
              return 'vendor-react';
            }
            if (id.includes('recharts') || id.includes('d3') || id.includes('victory') || id.includes('internmap') || id.includes('lodash')) {
              return 'vendor-charts';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            return 'vendor';
          }
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  }
})

