import { describeCameraError } from '../utils/helpers.js';

const DEFAULTS = Object.freeze({
  fps: 30,
  width: { ideal: 1280 },
  height: { ideal: 720 },
});

export class LensController {
  #stream = null;
  #video = null;
  #canvas = null;
  #fps = DEFAULTS.fps;

  attachVideo(element) {
    this.#video = element;
  }

  attachCanvas(element) {
    this.#canvas = element;
  }

  get videoElement() {
    return this.#video;
  }

  get fps() {
    return this.#fps;
  }

  async listCameras() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];

    let probeStream = null;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter((device) => device.kind === 'videoinput');

      if (cameras.every((camera) => camera.label)) {
        return cameras;
      }

      probeStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const refreshed = await navigator.mediaDevices.enumerateDevices();
      return refreshed.filter((device) => device.kind === 'videoinput');
    } finally {
      probeStream?.getTracks().forEach((track) => track.stop());
    }
  }

  #constraintsFor(selection) {
    const base = {
      width: DEFAULTS.width,
      height: DEFAULTS.height,
      frameRate: { ideal: this.#fps },
    };

    if (!selection || selection === 'default') {
      return { ...base, facingMode: 'environment' };
    }
    if (selection === 'front') {
      return { ...base, facingMode: 'user' };
    }
    return { ...base, deviceId: { exact: selection } };
  }

  async start(selection) {
    if (!this.#video) {
      throw new Error('Elemen video belum terpasang');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Perangkat tidak mendukung akses kamera');
    }

    this.stop();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: this.#constraintsFor(selection),
        audio: false,
      });

      this.#stream = stream;
      this.#video.srcObject = stream;

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Waktu tunggu video habis')), 10000);
        this.#video.addEventListener(
          'loadedmetadata',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });

      await this.#video.play();

      if (this.#canvas) {
        this.#canvas.width = this.#video.videoWidth;
        this.#canvas.height = this.#video.videoHeight;
      }

      return stream;
    } catch (error) {
      this.stop();
      throw new Error(describeCameraError(error));
    }
  }

  stop() {
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#stream = null;
    if (this.#video) {
      this.#video.srcObject = null;
    }
  }

  setFps(fps) {
    this.#fps = Math.min(60, Math.max(1, Number(fps) || DEFAULTS.fps));

    const [track] = this.#stream?.getVideoTracks?.() ?? [];
    track?.applyConstraints?.({ frameRate: { ideal: this.#fps } }).catch(() => {
      // Kegagalan applyConstraints tidak boleh menghentikan aplikasi.
    });
  }

  isFrameReady() {
    return Boolean(
      this.#video &&
      this.#video.readyState >= 2 &&
      this.#video.videoWidth > 0 &&
      this.#video.videoHeight > 0,
    );
  }
}
