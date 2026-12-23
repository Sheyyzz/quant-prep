import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * pdf.js decodes JBIG2 / JPEG 2000 images and ICC colors with WebAssembly modules that it
 * fetches at runtime from `wasmUrl`. Scanned books (like the Green Book) are mostly JBIG2,
 * so without these files their pages render blank. Serve them in dev and emit them on build.
 */
function pdfjsWasm(): Plugin {
  const dir = path.resolve(__dirname, 'node_modules/pdfjs-dist/wasm')
  const base = '/pdfjs/wasm/'
  const files = () => fs.readdirSync(dir).filter((f) => /\.(wasm|js)$|^LICENSE/.test(f) && !f.startsWith('quickjs'))
  return {
    name: 'pdfjs-wasm',
    configureServer(server) {
      server.middlewares.use(base, (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0].replace(/^\//, ''))
        if (!files().includes(name)) return next()
        res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.js') ? 'text/javascript' : 'text/plain')
        fs.createReadStream(path.join(dir, name)).pipe(res)
      })
    },
    generateBundle() {
      for (const f of files()) this.emitFile({ type: 'asset', fileName: `pdfjs/wasm/${f}`, source: fs.readFileSync(path.join(dir, f)) })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    pdfjsWasm(),
    VitePWA({
      registerType: 'autoUpdate',
      // Icons are already matched by globPatterns below.
      includeManifestIcons: false,
      injectRegister: 'auto',
      manifest: {
        name: 'Quant Prep',
        short_name: 'Quant Prep',
        description: 'Quant interview prep: calendar, tasks, drills, journal, roadmap',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#eceef6',
        theme_color: '#121216',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell + pdf.js wasm decoders (the reader works offline with a PDF already in IndexedDB).
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest,wasm}'],
        // Book PDFs are personal copies: never precached or cached (they live in IndexedDB only).
        globIgnores: ['**/*.pdf'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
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
