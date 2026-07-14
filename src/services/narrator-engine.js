import { pipeline } from '@huggingface/transformers';
import { NARRATOR_SETTINGS, toneInstructionFor, DEFAULT_TONE } from '../utils/settings.js';
import { supportsWebGPU, reportIssue } from '../utils/helpers.js';

function makeProgressReporter(onProgress) {
  if (!onProgress) return undefined;

  const seenFiles = new Map();
  let bestSoFar = 0;

  return (event) => {
    const key = event?.file || event?.name;
    if (!key) return;

    const value = typeof event?.progress === 'number'
      ? Math.min(100, Math.max(0, event.progress))
      : (event?.status === 'done' ? 100 : 0);

    seenFiles.set(key, value);

    const values = [...seenFiles.values()];
    const average = values.reduce((sum, v) => sum + v, 0) / values.length;

    bestSoFar = Math.max(bestSoFar, Math.round(average));
    onProgress(bestSoFar);
  };
}

export class NarratorEngine {
  #generator = null;
  #busy = false;
  #tone = DEFAULT_TONE;
  #backend = null;

  async load(onProgress) {
    const progress_callback = makeProgressReporter(onProgress);

    if (supportsWebGPU()) {
      try {
        this.#generator = await pipeline('text2text-generation', NARRATOR_SETTINGS.modelId, {
          device: 'webgpu',
          dtype: NARRATOR_SETTINGS.dtype,
          progress_callback,
        });
        this.#backend = 'webgpu';
        return;
      } catch (error) {
        reportIssue('WebGPU tidak cocok untuk generator, mencoba wasm', error);
      }
    }

    this.#generator = await pipeline('text2text-generation', NARRATOR_SETTINGS.modelId, {
      device: 'wasm',
      dtype: NARRATOR_SETTINGS.dtype,
      progress_callback,
    });
    this.#backend = 'wasm';
  }

  isReady() {
    return Boolean(this.#generator);
  }

  setTone(toneId) {
    this.#tone = toneId;
  }

  #composePrompt(subject) {
    const instruction = toneInstructionFor(this.#tone);
    return [
      `Write one concise and engaging fun fact in Indonesian about the vegetable "${subject}".`,
      `Tone: ${instruction}.`,
      'Use 2-3 short sentences, mention the vegetable name, avoid unsupported medical claims, and return only the fun fact.',
    ].join(' ');
  }

  async narrate(subject) {
    if (!this.isReady()) {
      throw new Error('Model generatif belum siap');
    }
    if (this.#busy) {
      throw new Error('Sedang menghasilkan fakta lain, coba lagi sebentar');
    }

    this.#busy = true;
    try {
      const prompt = this.#composePrompt(subject);
      const output = await this.#generator(prompt, { ...NARRATOR_SETTINGS.generation });

      const rawText = Array.isArray(output) ? output[0]?.generated_text : output?.generated_text;
      const text = (rawText || '').trim();

      if (!text) {
        throw new Error('Model generatif menghasilkan teks kosong');
      }

      return text;
    } finally {
      this.#busy = false;
    }
  }
}
