import { store } from '../core/store.js';

export class HeaderBar extends HTMLElement {
  #unsubscribe = null;

  connectedCallback() {
    this.className = 'header';
    this.innerHTML = `
      <div class="header-content">
        <div class="logo">
          <span class="logo-mark" aria-hidden="true">🌿</span>
          <span>SayurLens</span>
        </div>
        <div class="status-pill">
          <span class="status-dot"></span>
          <span class="status-text"></span>
        </div>
      </div>
    `;

    this._dot = this.querySelector('.status-dot');
    this._text = this.querySelector('.status-text');

    this.#unsubscribe = store.subscribe((state) => this.render(state));
  }

  disconnectedCallback() {
    this.#unsubscribe?.();
  }

  render(state) {
    this._text.textContent = state.modelStatus;
    this._dot.classList.toggle('active', state.modelReady);
  }
}

customElements.define('header-bar', HeaderBar);
