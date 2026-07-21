import { CAMERA_CONFIG } from '../config.js';
import { describeCameraError } from '../utils/index.js';

class CameraService {
  constructor() {
    this.stream = null;
    this.video = null;
    this.canvas = null;
    this.fps = CAMERA_CONFIG.defaultFps;
  }

  // TODO [Basic] inisiasi elemen video dan canvas
  initializeElements(videoId, canvasId) {
    this.video = document.getElementById(videoId);
    this.canvas = document.getElementById(canvasId);
  }

  // TODO [Basic] Tambahkan konfigurasi kamera untuk mendapatkan daftar perangkat input video
  // TODO [Basic] Dapatkan constraints kamera berdasarkan konfigurasi dan kamera yang dipilih
  async loadCameras(cameraSelect) {
    if (!navigator.mediaDevices?.enumerateDevices) return [];

    let probeStream = null;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      let cameras = devices.filter((device) => device.kind === 'videoinput');

      // Label perangkat baru terisi setelah izin kamera diberikan sekali,
      // jadi kalau masih kosong, minta izin dulu lalu enumerate ulang.
      if (cameras.length > 0 && !cameras.every((camera) => camera.label)) {
        probeStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const refreshed = await navigator.mediaDevices.enumerateDevices();
        cameras = refreshed.filter((device) => device.kind === 'videoinput');
      }

      if (cameraSelect && cameras.length > 0) {
        cameraSelect.innerHTML = cameras
          .map(
            (camera, index) =>
              `<option value="${camera.deviceId}">${camera.label || `Kamera ${index + 1}`}</option>`,
          )
          .join('');
      }

      return cameras;
    } finally {
      probeStream?.getTracks().forEach((track) => track.stop());
    }
  }

  #buildConstraints(selection) {
    const base = {
      width: { ideal: CAMERA_CONFIG.idealWidth },
      height: { ideal: CAMERA_CONFIG.idealHeight },
      frameRate: { ideal: this.fps },
    };

    if (!selection || selection === 'default') {
      return { ...base, facingMode: CAMERA_CONFIG.facingModes.default };
    }
    if (selection === 'front') {
      return { ...base, facingMode: CAMERA_CONFIG.facingModes.front };
    }
    return { ...base, deviceId: { exact: selection } };
  }

  // TODO [Basic] Memulai kamera dengan perangkat yang dipilih dan menampilkan pada elemen video
  async startCamera(videoId, canvasId, cameraSelect) {
    this.initializeElements(videoId, canvasId);

    if (!this.video) {
      throw new Error('Elemen video belum tersedia');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Perangkat tidak mendukung akses kamera');
    }

    this.stopCamera();

    const selection = cameraSelect?.value;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: this.#buildConstraints(selection),
        audio: false,
      });

      this.stream = stream;
      this.video.srcObject = stream;

      await new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Waktu tunggu video habis')),
          10000,
        );
        this.video.addEventListener(
          'loadedmetadata',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });

      await this.video.play();

      if (this.canvas) {
        this.canvas.width = this.video.videoWidth;
        this.canvas.height = this.video.videoHeight;
      }

      return stream;
    } catch (error) {
      this.stopCamera();
      throw new Error(describeCameraError(error));
    }
  }

  // TODO [Basic] Menghentikan siaran kamera dan membersihkan sumber daya
  stopCamera() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  // TODO [Skilled] Implementasikan metode untuk mengatur FPS kamera
  setFPS(fps) {
    this.fps = Math.min(
      CAMERA_CONFIG.maxFps,
      Math.max(CAMERA_CONFIG.minFps, Number(fps) || CAMERA_CONFIG.defaultFps),
    );

    const [track] = this.stream?.getVideoTracks?.() ?? [];
    track
      ?.applyConstraints?.({ frameRate: { ideal: this.fps } })
      .catch(() => {
        // Kegagalan applyConstraints tidak boleh menghentikan aplikasi;
        // frame rate tetap digating manual di loop deteksi.
      });
  }

  // TODO [Basic] Periksa apakah kamera sedang aktif
  isActive() {
    return Boolean(
      this.video &&
        this.video.readyState >= 2 &&
        this.video.videoWidth > 0 &&
        this.video.videoHeight > 0,
    );
  }
}

export default CameraService;
