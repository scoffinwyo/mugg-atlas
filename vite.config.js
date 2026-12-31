import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' lets the built site work from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  // The sharp shading for zoomed-in regions gets its own folder, so the app can fetch each image only when it is needed.
  build: { rollupOptions: { output: { assetFileNames: (a) => (a.originalFileNames?.some((f) => f.includes('relief-near')) ? 'assets/near/[name]-[hash][extname]' : 'assets/[name]-[hash][extname]') } } },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,webp,svg,webmanifest}'], globIgnores: ['**/node_modules/**/*', 'assets/near/**'],
        runtimeCaching: [{ urlPattern: /\/assets\/near\//, handler: 'CacheFirst', options: { cacheName: 'sharp-shading', expiration: { maxEntries: 60 }, cacheableResponse: { statuses: [200] } } }] },
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mugg Coffee Atlas',
        short_name: 'Mugg Atlas',
        description: 'A personal history of every coffee bag.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#24121a',
        theme_color: '#24121a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }
    })
  ]
});
