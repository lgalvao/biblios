import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import react from '@vitejs/plugin-react'
import { installApi } from './server/api.js'

export default defineConfig({
  plugins: [react(), vue(), {
    name: 'biblios-local-api',
    configureServer: installApi,
    configurePreviewServer: installApi
  }],
  server: {
    host: 'localhost', port: 3000, cors: false,
    fs: {
      // Supplying deny replaces Vite's defaults. Keep its credential rules too.
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '*.csv', '*.{db,sqlite,sqlite3}', '*.{db,sqlite,sqlite3}-{wal,shm,journal}'
      ]
    }
  },
  preview: { host: 'localhost', cors: false },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: { react: 'index.html', vue: 'vue.html' },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('/vue/') || id.includes('/@vue/') || id.includes('/pinia/')) return 'vendor-vue';
            if (id.includes('react') || id.includes('scheduler') || id.includes('prop-types')) {
              return 'vendor-react';
            }
            if (id.includes('/d3-') || id.includes('/topojson-client/') || id.includes('/internmap/')) {
              return 'vendor-geo';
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

