/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'ReadyForMySurgery',
        short_name: 'MySurgery',
        description: 'Get ready for planned surgery while you wait',
        theme_color: '#0e6e6e',
        background_color: '#f3f8f7',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp}'],
        navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/\.well-known\//],
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname === '/hospital.json', handler: 'NetworkFirst', options: { cacheName: 'hospital-config', networkTimeoutSeconds: 4 } }],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
