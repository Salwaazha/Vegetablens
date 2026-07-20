# SayurLens

Aplikasi web yang mengarahkan kamera ke sebuah sayuran, mengenali jenisnya dengan model
klasifikasi gambar (TensorFlow.js), lalu meminta model Transformers.js
menuliskan satu fakta menarik tentang sayuran tersebut.



## Menjalankan

```bash
npm install
npm run dev
```



## Struktur proyek

```
src/
  core/
    store.js        // state container pub-sub (EventTarget), pengganti useReducer
    scan-loop.js     // penjadwal deteksi berbasis requestAnimationFrame
  services/
    vision-engine.js     // load & jalankan model klasifikasi gambar (TFJS)
    narrator-engine.js   // load & jalankan model text2text (Transformers.js)
    lens-controller.js   // akses kamera (getUserMedia)
  components/
    app-shell.js     // orkestrator utama, custom element <app-shell>
    header-bar.js     // status model, custom element <header-bar>
    scanner-view.js  // video, kontrol kamera/FPS/tone, custom element <scanner-view>
    result-card.js   // tampilan idle/scanning/hasil, custom element <result-card>
  utils/
    settings.js      // konstanta konfigurasi
    helpers.js        // fungsi bantu (deteksi WebGPU, pesan error kamera, dst.)
  styles/main.css
```

## Perbedaan arsitektur dari versi React

- **Tidak ada framework UI.** Komponen dibuat dengan `HTMLElement` / Custom Elements
  bawaan browser, bukan React function components + JSX. Tidak ada virtual DOM —
  setiap komponen memperbarui `innerHTML`/atribut miliknya sendiri saat state berubah.
- **State management pub-sub, bukan reducer.** `store.js` adalah `EventTarget` yang
  di-`patch()` dan disiarkan lewat `CustomEvent('update')`. Komponen `subscribe()` ke
  store, mirip observer pattern, bukan `dispatch(action)` ala Flux/Redux.
- **Komunikasi antar-komponen lewat DOM events yang bubbling** (`toggle-scan`,
  `tone-change`, `copy-fact`, dst.), bukan lewat props/callback function seperti di
  React.
- **Loop deteksi berbasis `requestAnimationFrame`** dengan gating berdasar selisih
  waktu, bukan `setTimeout` rekursif yang dihitung dari FPS.

## PWA & Offline

Proyek ini memakai `vite-plugin-pwa` (berbasis Workbox) untuk menghasilkan:

- `public/manifest.json` — Web App Manifest (name, short_name, ikon 192/512, ikon
  maskable, theme/background color, display `standalone`) sehingga aplikasi dapat
  di-install ("Add to Home Screen" / tombol Install di address bar).
- `dist/sw.js` (di-generate otomatis saat `npm run build`) — Service Worker dengan
  precaching untuk seluruh aset inti (HTML, CSS, JS, ikon) **dan** berkas model
  klasifikasi TensorFlow.js (`model.json`, `weights.bin`, `metadata.json`) sehingga
  fitur deteksi sayuran tetap berfungsi dalam mode offline/pesawat setelah kunjungan
  pertama.
- Runtime caching (`CacheFirst`) untuk aset ONNX Runtime (`.wasm`) dan model
  Transformers.js dari Hugging Face, supaya fitur Fun Fact AI juga bisa dipakai
  ulang tanpa koneksi setelah pernah diunduh sekali.

Service worker hanya aktif pada hasil build (`npm run build && npm run preview`)
atau saat sudah di-deploy; pada `npm run dev` (mode development) SW tidak
diregistrasikan oleh Vite secara default.

Logika inti (ambang kepercayaan deteksi, prompt untuk model bahasa, alur
idle → scanning → hasil) sengaja dipertahankan sama supaya perbandingan
"before/after" arsitekturnya jelas.

## Model

Folder `public/model/` memuat model klasifikasi gambar (Teachable Machine, 18 label
sayuran) yang sama dengan versi sebelumnya — berkas model terlatih adalah data hasil
training, bukan bagian dari kode aplikasi yang ditulis ulang di proyek ini.
