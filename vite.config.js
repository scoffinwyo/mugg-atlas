import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' lets the built site work from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,webp,svg,webmanifest}'] },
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
