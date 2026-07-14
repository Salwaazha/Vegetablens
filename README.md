# SayurLens

Aplikasi web yang mengarahkan kamera ke sebuah sayuran, mengenali jenisnya dengan model
klasifikasi gambar (TensorFlow.js), lalu meminta model bahasa kecil (Transformers.js)
menuliskan satu fakta menarik tentang sayuran tersebut.

Ini adalah versi belajar yang ditulis ulang dari nol dengan arsitektur **vanilla
JavaScript + Web Components**, sebagai latihan membandingkan pendekatan dengan versi
aslinya yang dibangun pakai React.

## Menjalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:4173` lalu izinkan akses kamera. Model dimuat otomatis saat
halaman pertama kali dibuka (butuh koneksi internet untuk model bahasa, model deteksi
sudah tersedia offline di folder `public/model`).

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
- **Tanpa PWA/service worker dan tanpa library ikon** — ikon ditulis sebagai inline SVG
  supaya dependency lebih sedikit.

Logika inti (ambang kepercayaan deteksi, prompt untuk model bahasa, alur
idle → scanning → hasil) sengaja dipertahankan sama supaya perbandingan
"before/after" arsitekturnya jelas.

## Model

Folder `public/model/` memuat model klasifikasi gambar (Teachable Machine, 18 label
sayuran) yang sama dengan versi sebelumnya — berkas model terlatih adalah data hasil
training, bukan bagian dari kode aplikasi yang ditulis ulang di proyek ini.
