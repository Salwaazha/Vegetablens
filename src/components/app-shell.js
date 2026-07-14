import { store, Phase, NarrativeState } from '../core/store.js';
import { ScanLoop } from '../core/scan-loop.js';
import { VisionEngine } from '../services/vision-engine.js';
import { NarratorEngine } from '../services/narrator-engine.js';
import { LensController } from '../services/lens-controller.js';
import { passesConfidenceGate } from '../utils/settings.js';
import { reportIssue } from '../utils/helpers.js';

import './header-bar.js';
import './scanner-view.js';
import './result-card.js';

export class AppShell extends HTMLElement {
  #vision = new VisionEngine();
  #narrator = new NarratorEngine();
  #lens = new LensController();
  #scanLoop = null;
  #booted = false;
  #unsubscribe = null;

  connectedCallback() {
    if (this.#booted) return;
    this.#booted = true;

    // PENTING: pasang semua listener SEBELUM menulis innerHTML.
    // Saat innerHTML di-assign, browser meng-upgrade custom element anak
    // (mis. <scanner-view>) secara sinkron dan connectedCallback-nya bisa
    // langsung dispatch event yang bubbling (scanner-mounted). Kalau listener
    // dipasang setelah innerHTML, event pertama itu akan lewat begitu saja
    // sebelum ada yang mendengarkannya.
    this.addEventListener('scanner-mounted', (event) => {
      this.#lens.attachVideo(event.detail.video);
      this.#lens.attachCanvas(event.detail.canvas);
    });
    this.addEventListener('toggle-scan', (event) => this.#handleToggle(event.detail.cameraType));
    this.addEventListener('fps-change', (event) => this.#lens.setFps(event.detail.fps));
    this.addEventListener('tone-change', (event) => this.#narrator.setTone(event.detail.tone));
    this.addEventListener('copy-fact', (event) => this.#handleCopy(event.detail.text));

    this.innerHTML = `
      <header-bar></header-bar>
      <main class="main-content">
        <scanner-view></scanner-view>
        <result-card></result-card>
      </main>
      <footer class="footer"><p>Ditenagai TensorFlow.js &amp; Transformers.js</p></footer>
      <div class="toast-slot"></div>
    `;

    this.#unsubscribe = store.subscribe((state) => this.#renderToast(state));

    this.#bootModels();
  }

  disconnectedCallback() {
    this.#unsubscribe?.();
    this.#scanLoop?.stop();
    this.#lens.stop();
  }

  async #bootModels() {
    let visionProgress = 0;
    let narratorProgress = 0;
    let highestShown = 0;

    const pushStatus = () => {
      const overall = Math.round((visionProgress + narratorProgress) / 2);
      highestShown = Math.max(highestShown, overall);
      store.patch({ modelStatus: `Memuat Model AI... ${highestShown}%` });
    };

    const [visionResult, narratorResult] = await Promise.allSettled([
      this.#vision.load((progress) => {
        visionProgress = Math.max(visionProgress, progress);
        pushStatus();
      }),
      this.#narrator.load((progress) => {
        narratorProgress = Math.max(narratorProgress, progress);
        pushStatus();
      }),
    ]);

    if (visionResult.status === 'rejected') {
      reportIssue('Model deteksi gagal dimuat', visionResult.reason);
      store.patch({
        modelStatus: 'Gagal Memuat Model',
        errorMessage: 'Gagal memuat model deteksi sayuran. Muat ulang halaman untuk mencoba lagi.',
      });
      return;
    }

    if (narratorResult.status === 'rejected') {
      reportIssue('Model generator gagal dimuat (mode offline?)', narratorResult.reason);
      store.patch({ errorMessage: 'Model fun fact tidak tersedia offline. Deteksi sayuran tetap dapat digunakan.' });
    }

    store.patch({ modelStatus: 'Model AI Siap', modelReady: true });
  }

  async #handleToggle(cameraType) {
    if (store.state.isRunning) {
      this.#stopEverything();
      return;
    }

    if (!this.#vision.isReady() || !this.#narrator.isReady()) {
      store.patch({ errorMessage: 'Model AI belum siap' });
      return;
    }

    store.patch({ errorMessage: null });

    try {
      await this.#lens.start(cameraType);
      store.patch({ isRunning: true, phase: Phase.SCANNING });
      this.#startScanLoop();
    } catch (error) {
      reportIssue('Kamera gagal dimulai', error);
      store.patch({ isRunning: false, errorMessage: error.message });
    }
  }

  #stopEverything() {
    this.#scanLoop?.stop();
    this.#scanLoop = null;
    this.#lens.stop();
    store.patch({
      isRunning: false,
      phase: Phase.IDLE,
      detection: null,
      narrative: null,
      narrativeState: NarrativeState.IDLE,
      errorMessage: null,
    });
  }

  #startScanLoop() {
    this.#scanLoop = new ScanLoop({
      getFps: () => this.#lens.fps,
      isFrameReady: () => this.#lens.isFrameReady(),
      onTick: () => this.#tick(),
    });
    this.#scanLoop.start();
  }

  async #tick() {
    const videoEl = this.#lens.videoElement;
    if (!videoEl) return;

    let result;
    try {
      result = await this.#vision.classify(videoEl);
    } catch (error) {
      reportIssue('Prediksi gagal', error);
      return;
    }

    if (!passesConfidenceGate(result)) return;

    this.#scanLoop?.stop();
    this.#lens.stop();

    store.patch({
      isRunning: false,
      phase: Phase.DONE,
      detection: result,
      narrative: null,
      narrativeState: NarrativeState.LOADING,
    });

    try {
      const fact = await this.#narrator.narrate(result.label);
      store.patch({ narrative: fact, narrativeState: NarrativeState.READY });
    } catch (error) {
      reportIssue('Gagal menghasilkan fun fact', error);
      store.patch({ narrativeState: NarrativeState.ERROR });
    }
  }

  async #handleCopy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      reportIssue('Gagal menyalin ke clipboard', error);
      store.patch({ errorMessage: 'Gagal menyalin fakta ke clipboard' });
    }
  }

  #renderToast(state) {
    const slot = this.querySelector('.toast-slot');
    if (!slot) return;

    if (!state.errorMessage) {
      slot.innerHTML = '';
      return;
    }

    slot.innerHTML = `
      <div class="toast-error">
        <strong>Error:</strong> <span class="toast-message"></span>
        <button type="button" class="toast-close" aria-label="Tutup">&times;</button>
      </div>
    `;
    slot.querySelector('.toast-message').textContent = state.errorMessage;
    slot.querySelector('.toast-close').addEventListener('click', () => {
      store.patch({ errorMessage: null });
    });
  }
}

customElements.define('app-shell', AppShell);
