import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    svelte(),
    VitePWA({
      // App iOS/Android đã mang sẵn mọi file, không cần service worker.
      disable: mode === 'native',
      registerType: 'autoUpdate',
      manifest: {
        name: 'Caravan Chaos',
        short_name: 'Caravan',
        description: 'Đua lữ hành. Đặt cược. Lật kèo phiên chợ.',
        lang: 'vi',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#2a1b11',
        background_color: '#2a1b11',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,png,woff2}'],
        globIgnores: ['**/*devanagari*'],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
}));
