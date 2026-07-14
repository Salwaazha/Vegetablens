// Loop deteksi berbasis requestAnimationFrame + gating berdasarkan waktu tempuh,
// bukan setTimeout rekursif seperti pendekatan umum di React app.
// rAF berjalan tiap frame browser, tapi callback berat (onTick) hanya dipanggil
// ketika interval FPS yang diinginkan sudah lewat dan tidak ada tick lain yang masih berjalan.

export class ScanLoop {
  #handle = null;
  #busy = false;
  #lastTick = 0;
  #stopped = true;

  constructor({ getFps, isFrameReady, onTick }) {
    this.getFps = getFps;
    this.isFrameReady = isFrameReady;
    this.onTick = onTick;
  }

  start() {
    this.#stopped = false;
    this.#lastTick = 0;
    const step = (now) => {
      if (this.#stopped) return;

      const interval = 1000 / (this.getFps() || 30);
      const dueForTick = now - this.#lastTick >= interval;

      if (!this.#busy && dueForTick && this.isFrameReady()) {
        this.#lastTick = now;
        this.#busy = true;
        Promise.resolve(this.onTick())
          .catch(() => {})
          .finally(() => {
            this.#busy = false;
          });
      }

      this.#handle = requestAnimationFrame(step);
    };

    this.#handle = requestAnimationFrame(step);
  }

  stop() {
    this.#stopped = true;
    if (this.#handle !== null) {
      cancelAnimationFrame(this.#handle);
      this.#handle = null;
    }
  }
}
