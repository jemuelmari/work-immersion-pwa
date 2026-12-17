import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: { enabled: false },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Huwag ibigay ang index.html kapag binubuksan ang PDF/Word templates
        navigateFallbackDenylist: [/^\/templates\//],
        runtimeCaching: [
          {
            // Forms and templates (PDF, Word, CS Form 48): naka-save pagkabukas para magamit offline
            urlPattern: ({ url }) => url.pathname.startsWith('/templates/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'wi-templates',
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] }
            }
          },
          {
            // Supabase database reads lang (hindi auth, hindi storage). Para may makita kahit offline.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/rest/v1/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api-cache',
              networkTimeoutSeconds: 8,
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 3
              },
              cacheableResponse: {
                statuses: [200]
              }
            }
          },
          {
            // Inter font para pareho ang itsura kahit offline
            urlPattern: ({ url }) => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      },
      manifest: {
        name: 'Work Immersion App',
        short_name: 'WI App',
        description: 'Offline-first Work Immersion Tracker',
        theme_color: '#0F5E54',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'maskable-pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'pwa-180x180.png',
            sizes: '180x180',
            type: 'image/png'
          },
          {
            src: 'pwa-32x32.png',
            sizes: '32x32',
            type: 'image/png'
          },
          {
            src: 'pwa-16x16.png',
            sizes: '16x16',
            type: 'image/png'
          }
        ]
      }
    })
  ],
})
