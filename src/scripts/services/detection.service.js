import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgpu';
import { MODEL_CONFIG } from '../config.js';
import { argmax, isValidModelMetadata, logError } from '../utils/index.js';

// Praproses satu frame video/gambar menjadi tensor input model.
// Dibungkus tf.tidy agar semua tensor perantara (pixels, resized, dll)
// otomatis dibersihkan begitu fungsi selesai, hanya tensor hasil akhir
// yang keluar dan wajib di-dispose oleh pemanggil.
function preprocessFrame(imageElement, size) {
  return tf.tidy(() => {
    const pixels = tf.browser.fromPixels(imageElement);
    const resized = tf.image.resizeBilinear(pixels, [size, size]);
    return resized.toFloat().div(127.5).sub(1).expandDims(0);
  });
}

class DetectionService {
  constructor() {
    this.model = null;
    this.labels = [];
    this.imageSize = MODEL_CONFIG.defaultImageSize;
    this.backend = null;
    this.performanceStats = {
      operations: 0,
      totalTime: 0,
      averageTime: 0,
    };
  }

  // TODO [Basic] Muat model dan metadata secara bersamaan, lalu simpan ke instance
  // TODO [Advance] Implementasikan strategi Backend Adaptive
  async loadModel(onProgress) {
    await this.#chooseBackend();

    const [model, metadata] = await Promise.all([
      tf.loadLayersModel(MODEL_CONFIG.modelUrl, {
        onProgress: (fraction) => {
          onProgress?.(Math.round(Math.min(1, Math.max(0, fraction)) * 100));
        },
      }),
      fetch(MODEL_CONFIG.metadataUrl).then((response) => response.json()),
    ]);

    if (!isValidModelMetadata(metadata)) {
      throw new Error('Metadata model tidak valid');
    }

    const outputShape = model.outputs[0].shape;
    const outputUnits = outputShape[outputShape.length - 1];
    if (outputUnits !== metadata.labels.length) {
      throw new Error(
        'Jumlah output model tidak sesuai dengan jumlah label pada metadata',
      );
    }

    this.model = model;
    this.labels = metadata.labels;
    this.imageSize = metadata.imageSize || MODEL_CONFIG.defaultImageSize;

    onProgress?.(100);
  }

  // Backend Adaptif: cek dukungan WebGPU (navigator.gpu) lebih dulu,
  // fallback otomatis ke WebGL kalau tidak tersedia / gagal diinisialisasi.
  async #chooseBackend() {
    const supportsWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;

    if (supportsWebGPU) {
      try {
        await tf.setBackend('webgpu');
        await tf.ready();
        this.backend = 'webgpu';
        return;
      } catch (error) {
        logError('WebGPU tidak tersedia untuk deteksi, memakai WebGL', error);
      }
    }

    await tf.setBackend('webgl');
    await tf.ready();
    this.backend = 'webgl';
  }

  isReady() {
    return Boolean(this.model) && this.labels.length > 0;
  }

  // TODO [Basic] Lakukan prediksi pada elemen gambar yang diberikan dan kembalikan hasilnya
  async predict(imageElement) {
    if (!this.isReady()) {
      throw new Error('Model deteksi belum siap');
    }

    const startTime = performance.now();

    let inputTensor;
    let outputTensor;
    let scores;

    try {
      inputTensor = preprocessFrame(imageElement, this.imageSize);

      // Manajemen Memori: siklus predict dibungkus tf.tidy supaya tensor
      // perantara di dalam model.predict() ikut didispose otomatis.
      outputTensor = tf.tidy(() => {
        const raw = this.model.predict(inputTensor);
        return Array.isArray(raw) ? raw[0] : raw;
      });

      scores = await outputTensor.data();
    } finally {
      // Dispose manual untuk tensor input & output yang keluar dari tf.tidy.
      inputTensor?.dispose();
      outputTensor?.dispose();
    }

    const bestIndex = argmax(scores);
    const score = scores[bestIndex];

    this.#recordPerformance(performance.now() - startTime);

    return {
      label: this.labels[bestIndex],
      score,
      confidence: Math.round(score * 100),
      isValid: true,
    };
  }

  #recordPerformance(durationMs) {
    this.performanceStats.operations += 1;
    this.performanceStats.totalTime += durationMs;
    this.performanceStats.averageTime =
      this.performanceStats.totalTime / this.performanceStats.operations;
  }
}

export default DetectionService;
