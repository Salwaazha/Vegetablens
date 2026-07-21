import '../styles/styles.css';
import App from './pages/app.js';

document.addEventListener('DOMContentLoaded', async () => {
  const app = new App({
    container: document.querySelector('#main-content'),
  });

  await app.renderPage();

  if (typeof lucide !== 'undefined') {
    lucide.createIcons();
  }
});

// Registrasi Service Worker (sw.js hanya dihasilkan pada production build
// oleh WorkboxWebpackPlugin.GenerateSW, lihat webpack.prod.js) agar aplikasi
// tetap dapat diakses dan diinstal (PWA) meski tanpa koneksi internet.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('Gagal mendaftarkan service worker:', error);
    });
  });
}
