import { defineConfig } from 'vite';

// Proyek ini sengaja tidak memakai plugin framework apa pun.
// UI dibangun dengan Web Components native, jadi Vite hanya perlu
// mem-bundle modul JS + aset statis (model TFJS, ikon, dsb).
export default defineConfig({
  build: {
    target: 'esnext',
  },
  server: {
    port: 4173,
    host: true,
  },
  preview: {
    port: 4174,
    host: true,
  },
});
