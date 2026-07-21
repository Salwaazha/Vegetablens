import {
  generateCameraSection,
  generateInfoPanel,
  generateFooter,
} from '../../templates.js';
import CameraService from '../../services/camera.service.js';
import DetectionService from '../../services/detection.service.js';
import RootFactsService from '../../services/rootfacts.service.js';
import { ScanLoop } from '../../utils/scan-loop.js';
import { APP_CONFIG } from '../../config.js';
import {
  hideElement,
  showElement,
  setElementText,
  setElementHTML,
  addFadeInAnimation,
  logError,
} from '../../utils/index.js';

export default class HomePage {
  #camera = new CameraService();
  #detection = new DetectionService();
  #narrator = new RootFactsService();
  #scanLoop = null;

  #els = {};
  #isRunning = false;
  #modelReady = false;

  async render() {
    return `
      <main class="main-content">
        ${generateCameraSection()}
        ${generateInfoPanel()}
      </main>
      ${generateFooter()}
    `;
  }

  async afterRender() {
    this.#cacheElements();
    this.#bindControls();
    this.#setCameraRunningUI(false);
    this.#els.toggleBtn.disabled = true;
    this.#els.toggleBtn.style.opacity = '0.6';
    await this.#bootModels();
  }

  #cacheElements() {
    this.#els = {
      video: document.getElementById('media-video'),
      canvas: document.getElementById('media-canvas'),
      placeholder: document.getElementById('camera-placeholder'),
      overlay: document.getElementById('camera-overlay'),
      toggleBtn: document.getElementById('btn-toggle'),
      cameraSelect: document.getElementById('camera-select'),
      fpsSlider: document.getElementById('fps-slider'),
      fpsLabel: document.getElementById('fps-label'),
      toneSelect: document.getElementById('tone-select'),

      stateIdle: document.getElementById('state-idle'),
      stateLoading: document.getElementById('state-loading'),
      stateResult: document.getElementById('state-result'),

      detectedName: document.getElementById('detected-name'),
      detectedConfidence: document.getElementById('detected-confidence'),
      confidenceFill: document.getElementById('confidence-fill'),

      funFactLoading: document.getElementById('fun-fact-loading'),
      funFactContent: document.getElementById('fun-fact-content'),
      funFactText: document.getElementById('fun-fact-text'),
      copyBtn: document.getElementById('btn-copy'),

      statusDot: document.getElementById('status-dot'),
      statusText: document.getElementById('status-text'),
    };
  }

  #bindControls() {
    const { toggleBtn, fpsSlider, fpsLabel, toneSelect, copyBtn } = this.#els;

    toggleBtn.addEventListener('click', () => this.#handleToggle());

    fpsSlider.addEventListener('input', (event) => {
      const value = Number(event.target.value);
      fpsLabel.textContent = `${value} FPS`;
      this.#camera.setFPS(value);
    });

    toneSelect.addEventListener('change', (event) => {
      this.#narrator.setTone(event.target.value);
    });

    copyBtn.addEventListener('click', () => this.#handleCopy());
  }

  async #bootModels() {
    this.#setHeaderStatus('Menunggu Model...', false);

    let visionProgress = 0;
    let narratorProgress = 0;
    let highestShown = 0;

    const pushStatus = () => {
      const overall = Math.round((visionProgress + narratorProgress) / 2);
      highestShown = Math.max(highestShown, overall);
      this.#setHeaderStatus(`Menunggu Model... ${highestShown}%`, false);
    };

    const [visionResult, narratorResult] = await Promise.allSettled([
      this.#detection.loadModel((progress) => {
        visionProgress = Math.max(visionProgress, progress);
        pushStatus();
      }),
      this.#narrator.loadModel((progress) => {
        narratorProgress = Math.max(narratorProgress, progress);
        pushStatus();
      }),
    ]);

    if (visionResult.status === 'rejected') {
      logError('Model deteksi gagal dimuat', visionResult.reason);
      this.#setHeaderStatus('Gagal Memuat Model', false);
      return;
    }

    if (narratorResult.status === 'rejected') {
      logError('Model generator gagal dimuat (mode offline?)', narratorResult.reason);
      this.#setHeaderStatus('Model AI Siap (Fun Fact terbatas)', true);
    } else {
      this.#setHeaderStatus('Model AI Siap', true);
    }

    this.#modelReady = true;
    this.#els.toggleBtn.disabled = false;
    this.#els.toggleBtn.style.opacity = '1';
  }

  #setHeaderStatus(text, ready) {
    setElementText(this.#els.statusText, text);
    this.#els.statusDot.classList.toggle('active', ready);
  }

  async #handleToggle() {
    if (this.#isRunning) {
      this.#stopEverything();
      return;
    }

    if (!this.#modelReady || !this.#detection.isReady()) {
      logError('Toggle scan', new Error('Model AI belum siap'));
      return;
    }

    try {
      await this.#camera.startCamera(
        'media-video',
        'media-canvas',
        this.#els.cameraSelect,
      );

      this.#isRunning = true;
      this.#setCameraRunningUI(true);
      this.#startScanLoop();
    } catch (error) {
      logError('Kamera gagal dimulai', error);
      this.#isRunning = false;
      this.#setCameraRunningUI(false);
    }
  }

  #setCameraRunningUI(running) {
    const { video, placeholder, overlay, toggleBtn, cameraSelect, fpsSlider, toneSelect } =
      this.#els;

    hideElement(running ? placeholder : video);
    showElement(running ? video : placeholder);
    overlay.classList.toggle('active', running);
    toggleBtn.classList.toggle('scanning', running);

    cameraSelect.disabled = running;
    fpsSlider.disabled = running;
    toneSelect.disabled = running;
  }

  #stopEverything() {
    this.#scanLoop?.stop();
    this.#scanLoop = null;
    this.#camera.stopCamera();
    this.#isRunning = false;
    this.#setCameraRunningUI(false);
  }

  #startScanLoop() {
    this.#scanLoop = new ScanLoop({
      getFps: () => this.#camera.fps,
      isFrameReady: () => this.#camera.isActive(),
      onTick: () => this.#tick(),
    });
    this.#scanLoop.start();
  }

  async #tick() {
    if (!this.#els.video) return;

    let result;
    try {
      result = await this.#detection.predict(this.#els.video);
    } catch (error) {
      logError('Prediksi gagal', error);
      return;
    }

    const passesGate = result?.isValid && result.confidence >= APP_CONFIG.detectionConfidenceThreshold;
    if (!passesGate) return;

    this.#scanLoop?.stop();
    this.#camera.stopCamera();
    this.#isRunning = false;
    this.#setCameraRunningUI(false);

    this.#showResult(result);
    await this.#generateFunFact(result.label);
  }

  #showResult(result) {
    const { stateIdle, stateLoading, stateResult, detectedName, detectedConfidence, confidenceFill } =
      this.#els;

    hideElement(stateIdle);
    hideElement(stateLoading);
    showElement(stateResult);
    addFadeInAnimation(stateResult);

    setElementText(detectedName, result.label);
    setElementText(detectedConfidence, `${result.confidence}%`);
    confidenceFill.style.width = `${result.confidence}%`;
  }

  async #generateFunFact(label) {
    const { funFactLoading, funFactContent, funFactText } = this.#els;

    showElement(funFactLoading);
    hideElement(funFactContent);

    try {
      const fact = await this.#narrator.generateFacts(label, this.#els.toneSelect.value);
      setElementText(funFactText, fact);
    } catch (error) {
      logError('Gagal menghasilkan fun fact', error);
      setElementText(
        funFactText,
        'Maaf, fakta menarik gagal dibuat. Coba pindai ulang sayurannya.',
      );
    } finally {
      hideElement(funFactLoading);
      showElement(funFactContent);
    }
  }

  async #handleCopy() {
    const text = this.#els.funFactText.textContent;
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      setElementHTML(this.#els.copyBtn, '<i data-lucide="check" width="18" height="18"></i>');
      if (typeof lucide !== 'undefined') lucide.createIcons();

      setTimeout(() => {
        setElementHTML(this.#els.copyBtn, '<i data-lucide="copy" width="18" height="18"></i>');
        if (typeof lucide !== 'undefined') lucide.createIcons();
      }, 1500);
    } catch (error) {
      logError('Gagal menyalin ke clipboard', error);
    }
  }
}
