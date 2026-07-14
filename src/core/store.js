// Store sederhana berbasis EventTarget (observer pattern).
// Bukan Flux/reducer seperti React - ini pub/sub murni:
// komponen subscribe(), lalu dipanggil ulang setiap kali state berubah.

export const Phase = Object.freeze({
  IDLE: 'idle',
  SCANNING: 'scanning',
  DONE: 'done',
});

export const NarrativeState = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
});

const initialState = Object.freeze({
  phase: Phase.IDLE,
  isRunning: false,
  modelStatus: 'Menyiapkan model AI...',
  modelReady: false,
  detection: null,
  narrative: null,
  narrativeState: NarrativeState.IDLE,
  errorMessage: null,
  tone: 'normal',
});

class Store extends EventTarget {
  #state;

  constructor(state) {
    super();
    this.#state = { ...state };
  }

  get state() {
    return this.#state;
  }

  patch(partial) {
    this.#state = { ...this.#state, ...partial };
    this.dispatchEvent(new CustomEvent('update', { detail: this.#state }));
    return this.#state;
  }

  reset(keys) {
    const resetSlice = {};
    for (const key of keys) {
      resetSlice[key] = initialState[key];
    }
    return this.patch(resetSlice);
  }

  subscribe(listener) {
    const handler = (event) => listener(event.detail);
    this.addEventListener('update', handler);
    listener(this.#state); // panggil sekali dengan state saat ini (mirip initial render)
    return () => this.removeEventListener('update', handler);
  }
}

export const store = new Store(initialState);
