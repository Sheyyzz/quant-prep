import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('pdfjs-dist')) return 'pdfjs'
          if (/recharts|d3-|victory|decimal\.js|eventemitter3|immer|redux|reselect/.test(id)) return 'charts'
          if (/react-dom|react-router|scheduler|\/react\//.test(id)) return 'react'
          return 'vendor'
        },
      },
    },
  },
})
