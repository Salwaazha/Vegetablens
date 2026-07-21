const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const WorkboxWebpackPlugin = require('workbox-webpack-plugin');

module.exports = merge(common, {
  mode: 'production',
  devtool: false,
  module: {
    rules: [
      {
        test: /\.css$/i,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
    ],
  },
  plugins: [
    new CleanWebpackPlugin(),
    new MiniCssExtractPlugin({
      filename: '[name].[contenthash].css',
    }),
    new WorkboxWebpackPlugin.GenerateSW({
      swDest: 'sw.js',
      // Precache tidak hanya .js/.css/.html bawaan webpack, tapi juga aset
      // yang disalin CopyWebpackPlugin: ikon, favicon, manifest, dan yang
      // paling penting berkas model klasifikasi (.json & .bin) agar deteksi
      // sayuran tetap berfungsi dalam mode offline/pesawat.
      include: [/\.html$/, /\.css$/, /\.js$/, /\.png$/, /\.ico$/, /\.json$/, /\.bin$/],
      maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
      cleanupOutdatedCaches: true,
      clientsClaim: true,
      skipWaiting: true,
      runtimeCaching: [
        {
          urlPattern: /^https:\/\/api\./i,
          handler: 'NetworkFirst',
          options: {
            cacheName: 'api-cache',
            expiration: {
              maxEntries: 50,
              maxAgeSeconds: 60 * 60 * 24,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
          },
        },
        {
          // Modul Transformers.js sendiri + model generatifnya diunduh dari
          // CDN (jsDelivr/Hugging Face) saat pertama kali dipakai; cache
          // agar sesi berikutnya (termasuk offline) tidak perlu unduh ulang.
          urlPattern: ({ url }) =>
            url.hostname.includes('huggingface.co') ||
            url.hostname.includes('hf.co') ||
            url.hostname.includes('jsdelivr.net') ||
            url.hostname.includes('unpkg.com'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'narrator-model-cache',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 24 * 30,
            },
            cacheableResponse: {
              statuses: [0, 200],
            },
          },
        },
        {
          // Runtime ONNX (.wasm) milik Transformers.js, di-cache begitu
          // pernah diunduh agar pemakaian berikutnya tidak perlu unduh ulang.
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
      ],
    }),
  ],
});
