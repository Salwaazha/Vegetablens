import { store, Phase, NarrativeState } from '../core/store.js';

const ICONS = {
  sparkle:
    '<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  bulb:
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
  copy:
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  share:
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.6" x2="15.4" y2="6.4"/><line x1="8.6" y1="13.4" x2="15.4" y2="17.6"/></svg>',
};

export class ResultCard extends HTMLElement {
  #unsubscribe = null;

  connectedCallback() {
    this.className = 'results-section';
    this.setAttribute('aria-live', 'polite');
    this.#unsubscribe = store.subscribe((state) => this.render(state));
  }

  disconnectedCallback() {
    this.#unsubscribe?.();
  }

  render(state) {
    if (state.phase === Phase.IDLE) return this.#renderIdle(state.errorMessage);
    if (state.phase === Phase.SCANNING) return this.#renderScanning();
    if (state.phase === Phase.DONE) return this.#renderDone(state);
  }

  #renderIdle(errorMessage) {
    this.innerHTML = `
      <div class="result-card idle-card">
        <div class="idle-icon">${ICONS.sparkle}</div>
        <h2>Scan Sayuran</h2>
        <p>Ketuk tombol di bawah untuk memulai dan temukan fakta menarik tentang sayuran!</p>
        ${errorMessage ? `<p class="inline-error"></p>` : ''}
      </div>
    `;
    if (errorMessage) {
      this.querySelector('.inline-error').textContent = errorMessage;
    }
  }

  #renderScanning() {
    this.innerHTML = `
      <div class="result-card loading-card">
        <div class="loading-animation">
          <div class="loading-ring"></div>
          <div class="loading-icon">${ICONS.search}</div>
        </div>
        <h2>Mencari...</h2>
        <p>Sedang mengidentifikasi sayuran Anda</p>
      </div>
    `;
  }

  #renderDone(state) {
    const { detection, narrative, narrativeState } = state;
    if (!detection) return;

    let factBlockHtml;
    if (narrativeState === NarrativeState.LOADING) {
      factBlockHtml = `
        <div class="fun-fact-loading">
          <div class="fun-fact-loading-spinner"></div>
          <span>Memuat fakta menarik...</span>
        </div>`;
    } else if (narrativeState === NarrativeState.ERROR) {
      factBlockHtml = `<div class="fact-error">Gagal menghasilkan fakta menarik. Mode offline atau layanan tidak tersedia.</div>`;
    } else {
      factBlockHtml = `<span class="fun-fact-text-value"></span>`;
    }

    this.innerHTML = `
      <div class="result-card result-main">
        <div class="detected-badge">${ICONS.check}<span class="detected-name"></span></div>

        <div class="fun-fact-card">
          <div class="fun-fact-icon">${ICONS.bulb}</div>
          <div class="fun-fact-body">
            <div class="fun-fact-text">${factBlockHtml}</div>
            ${narrativeState === NarrativeState.READY ? `<button type="button" class="copy-btn" title="Salin fakta">${ICONS.copy}</button>` : ''}
          </div>
        </div>

        <div class="confidence-bar">
          <span class="confidence-label">Kepercayaan</span>
          <div class="confidence-track"><div class="confidence-fill"></div></div>
          <span class="confidence-value"></span>
        </div>

        <div class="share-hint">${ICONS.share}<span>Salin dan bagikan ke teman!</span></div>
      </div>
    `;

    this.querySelector('.detected-name').textContent = detection.label;
    this.querySelector('.confidence-fill').style.width = `${detection.confidence}%`;
    this.querySelector('.confidence-value').textContent = `${detection.confidence}%`;

    if (narrativeState === NarrativeState.READY) {
      this.querySelector('.fun-fact-text-value').textContent = narrative;
      this.querySelector('.copy-btn').addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('copy-fact', { bubbles: true, detail: { text: narrative } }));
      });
    }
  }
}

customElements.define('result-card', ResultCard);
