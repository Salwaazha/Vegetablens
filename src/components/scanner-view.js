import { store } from '../core/store.js';
import { TONE_PRESETS, DEFAULT_TONE } from '../utils/settings.js';

const ICONS = {
  camera:
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  scan:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="3" y1="12" x2="21" y2="12"/></svg>',
  mic:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>',
};

export class ScannerView extends HTMLElement {
  #unsubscribe = null;

  connectedCallback() {
    this.innerHTML = `
      <section class="camera-section" aria-label="Kamera dan kontrol pemindaian">
        <div class="camera-container">
          <div class="camera-wrapper">
            <video autoplay muted playsinline class="hidden"></video>
            <canvas class="hidden"></canvas>
            <div class="camera-overlay"><div class="overlay-frame"></div></div>
            <div class="camera-placeholder">
              ${ICONS.camera}
              <p>Kamera tidak aktif</p>
              <p class="placeholder-error"></p>
            </div>
          </div>

          <div class="camera-controls">
            <button type="button" class="capture-btn" aria-label="Mulai atau hentikan pemindaian">
              ${ICONS.scan}
            </button>
          </div>

          <div class="settings-bar">
            <div class="setting-item">
              ${ICONS.camera}
              <select class="camera-select">
                <option value="default">Belakang</option>
                <option value="front">Depan</option>
              </select>
            </div>

            <div class="setting-item fps-setting">
              <span class="fps-label">30 FPS</span>
              <input class="fps-slider" type="range" min="15" max="60" step="15" value="30" />
            </div>

            <div class="setting-item tone-setting">
              ${ICONS.mic}
              <select class="tone-select">
                ${TONE_PRESETS.map((tone) => `<option value="${tone.id}">${tone.label}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
      </section>
    `;

    this._video = this.querySelector('video');
    this._canvas = this.querySelector('canvas');
    this._placeholder = this.querySelector('.camera-placeholder');
    this._placeholderError = this.querySelector('.placeholder-error');
    this._overlay = this.querySelector('.camera-overlay');
    this._toggleBtn = this.querySelector('.capture-btn');
    this._cameraSelect = this.querySelector('.camera-select');
    this._fpsSlider = this.querySelector('.fps-slider');
    this._fpsLabel = this.querySelector('.fps-label');
    this._toneSelect = this.querySelector('.tone-select');
    this._toneSelect.value = DEFAULT_TONE;

    this.#bindControls();

    // Beri tahu induk (app-shell) bahwa elemen video/canvas sudah siap dipakai.
    this.dispatchEvent(new CustomEvent('scanner-mounted', {
      bubbles: true,
      detail: { video: this._video, canvas: this._canvas },
    }));

    this.#unsubscribe = store.subscribe((state) => this.render(state));
  }

  disconnectedCallback() {
    this.#unsubscribe?.();
  }

  #bindControls() {
    this._toggleBtn.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('toggle-scan', {
        bubbles: true,
        detail: { cameraType: this._cameraSelect.value },
      }));
    });

    this._fpsSlider.addEventListener('input', (event) => {
      const value = Number(event.target.value);
      this._fpsLabel.textContent = `${value} FPS`;
      this.dispatchEvent(new CustomEvent('fps-change', { bubbles: true, detail: { fps: value } }));
    });

    this._toneSelect.addEventListener('change', (event) => {
      this.dispatchEvent(new CustomEvent('tone-change', { bubbles: true, detail: { tone: event.target.value } }));
    });
  }

  render(state) {
    const running = state.isRunning;

    this._video.classList.toggle('hidden', !running);
    this._placeholder.classList.toggle('hidden', running);
    this._overlay.classList.toggle('active', running);
    this._toggleBtn.classList.toggle('scanning', running);
    this._toggleBtn.disabled = !state.modelReady;
    this._toggleBtn.style.opacity = state.modelReady ? '1' : '0.6';

    this._cameraSelect.disabled = running;
    this._fpsSlider.disabled = running;
    this._toneSelect.disabled = running;

    this._placeholderError.textContent = running ? '' : (state.errorMessage || '');
  }
}

customElements.define('scanner-view', ScannerView);
