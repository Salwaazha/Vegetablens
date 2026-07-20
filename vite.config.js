import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Proyek ini sengaja tidak memakai plugin framework apa pun.
// UI dibangun dengan Web Components native, jadi Vite hanya perlu
// mem-bundle modul JS + aset statis (model TFJS, ikon, dsb).
//
// Plugin PWA (vite-plugin-pwa + Workbox) ditambahkan khusus untuk
// menghasilkan Web App Manifest yang tervalidasi dan Service Worker
// dengan precaching, termasuk berkas model AI (.json/.bin) agar
// deteksi tetap berfungsi dalam mode offline/pesawat.
export default defineConfig({
  build: {
    target: 'esnext',
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: false, // manifest.json sudah disediakan manual di /public
      includeAssets: ['favicon.ico', 'icons/*.png'],
      workbox: {
        // Precache aset inti (HTML/CSS/JS/ikon) + berkas model TFJS
        // (model.json, weights.bin, metadata.json) agar tetap terpakai
        // sepenuhnya tanpa koneksi internet.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,bin}'],
        globIgnores: ['**/node_modules/**/*'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            // Runtime ONNX (.wasm) milik Transformers.js berukuran besar,
            // jadi sengaja tidak di-precache di awal (supaya load pertama
            // tetap ringan) tapi tetap di-cache begitu pernah diunduh, agar
            // pemakaian berikutnya (termasuk offline) tidak perlu unduh ulang.
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'onnx-runtime-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Model generatif Transformers.js diunduh dari CDN Hugging Face
            // saat pertama kali dipakai; cache agar sesi berikutnya bisa
            // dimuat kembali secara offline.
            urlPattern: ({ url }) =>
              url.hostname.includes('huggingface.co') || url.hostname.includes('hf.co'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'narrator-model-cache',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 4173,
    host: true,
  },
  preview: {
    port: 4174,
    host: true,
  },
});
