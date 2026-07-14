import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgpu';
import { supportsWebGPU, looksLikeValidMetadata, reportIssue } from '../utils/helpers.js';
import { SCAN_SETTINGS } from '../utils/settings.js';

const MODEL_PATH = '/model/model.json';
const METADATA_PATH = '/model/metadata.json';

// Fungsi murni terpisah dari class - lebih mudah diuji sendiri-sendiri.
function preprocessFrame(imageElement, size) {
  return tf.tidy(() => {
    const pixels = tf.browser.fromPixels(imageElement);
    const resized = tf.image.resizeBilinear(pixels, [size, size]);
    return resized.toFloat().div(127.5).sub(1).expandDims(0);
  });
}

function argmax(values) {
  let bestIndex = 0;
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] > values[bestIndex]) bestIndex = i;
  }
  return bestIndex;
}

export class VisionEngine {
  #model = null;
  #labels = [];
  #imageSize = SCAN_SETTINGS.targetImageSize;
  #backend = null;

  async #chooseBackend() {
    if (supportsWebGPU()) {
      try {
        await tf.setBackend('webgpu');
        await tf.ready();
        this.#backend = 'webgpu';
        return;
      } catch (error) {
        reportIssue('WebGPU tidak tersedia untuk deteksi, memakai WebGL', error);
      }
    }
    await tf.setBackend('webgl');
    await tf.ready();
    this.#backend = 'webgl';
  }

  get backend() {
    return this.#backend;
  }

  async load(onProgress) {
    await this.#chooseBackend();

    const [model, metadata] = await Promise.all([
      tf.loadLayersModel(MODEL_PATH, {
        onProgress: (fraction) => {
          onProgress?.(Math.round(Math.min(1, Math.max(0, fraction)) * 100));
        },
      }),
      fetch(METADATA_PATH).then((response) => response.json()),
    ]);

    if (!looksLikeValidMetadata(metadata)) {
      throw new Error('Metadata model tidak valid');
    }

    const outputShape = model.outputs[0].shape;
    const outputUnits = outputShape[outputShape.length - 1];
    if (outputUnits !== metadata.labels.length) {
      throw new Error('Jumlah output model tidak sesuai dengan jumlah label pada metadata');
    }

    this.#model = model;
    this.#labels = metadata.labels;
    this.#imageSize = metadata.imageSize || SCAN_SETTINGS.targetImageSize;

    onProgress?.(100);
  }

  isReady() {
    return Boolean(this.#model) && this.#labels.length > 0;
  }

  async classify(imageElement) {
    if (!this.isReady()) {
      throw new Error('Model deteksi belum siap');
    }

    let inputTensor;
    let outputTensor;
    let scores;

    try {
      inputTensor = preprocessFrame(imageElement, this.#imageSize);

      outputTensor = tf.tidy(() => {
        const raw = this.#model.predict(inputTensor);
        return Array.isArray(raw) ? raw[0] : raw;
      });

      scores = await outputTensor.data();
    } finally {
      inputTensor?.dispose();
      outputTensor?.dispose();
    }

    const bestIndex = argmax(scores);
    const score = scores[bestIndex];

    return {
      label: this.#labels[bestIndex],
      score,
      confidence: Math.round(score * 100),
    };
  }
}
