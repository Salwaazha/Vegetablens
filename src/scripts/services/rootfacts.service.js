import { pipeline } from '@huggingface/transformers';
import { GENERATOR_CONFIG, TONE_PRESETS, DEFAULT_TONE } from '../config.js';
import { sanitizePromptInput, logError } from '../utils/index.js';

function toneInstructionFor(toneId) {
  const preset = TONE_PRESETS.find((entry) => entry.id === toneId);
  return (preset || TONE_PRESETS[0]).instruction;
}

// Gabungkan progress dari beberapa berkas model (shards) menjadi satu
// persentase gabungan untuk ditampilkan di UI loading.
function makeProgressReporter(onProgress) {
  if (!onProgress) return undefined;

  const seenFiles = new Map();
  let bestSoFar = 0;

  return (event) => {
    const key = event?.file || event?.name;
    if (!key) return;

    const value =
      typeof event?.progress === 'number'
        ? Math.min(100, Math.max(0, event.progress))
        : event?.status === 'done'
          ? 100
          : 0;

    seenFiles.set(key, value);

    const values = [...seenFiles.values()];
    const average = values.reduce((sum, v) => sum + v, 0) / values.length;

    bestSoFar = Math.max(bestSoFar, Math.round(average));
    onProgress(bestSoFar);
  };
}

class RootFactsService {
  constructor() {
    this.generator = null;
    this.isModelLoaded = false;
    this.isGenerating = false;
    this.currentBackend = null;
    this.currentTone = DEFAULT_TONE;
  }

  // TODO [Basic] Muat model dan inisialisasi pipeline text2text-generation
  // TODO [Advance] Implementasikan strategi Backend Adaptive
  async loadModel(onProgress) {
    const progress_callback = makeProgressReporter(onProgress);
    const supportsWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;

    if (supportsWebGPU) {
      try {
        this.generator = await pipeline(
          'text2text-generation',
          GENERATOR_CONFIG.modelId,
          {
            device: 'webgpu',
            dtype: GENERATOR_CONFIG.dtype,
            progress_callback,
          },
        );
        this.currentBackend = 'webgpu';
        this.isModelLoaded = true;
        return;
      } catch (error) {
        logError('WebGPU tidak cocok untuk generator, mencoba wasm', error);
      }
    }

    // Fallback ke WASM: Transformers.js/ONNX Runtime tidak menyediakan
    // backend WebGL untuk model generatif, jadi WASM dipakai sebagai
    // fallback CPU yang paling kompatibel di semua browser.
    this.generator = await pipeline(
      'text2text-generation',
      GENERATOR_CONFIG.modelId,
      {
        device: 'wasm',
        dtype: GENERATOR_CONFIG.dtype,
        progress_callback,
      },
    );
    this.currentBackend = 'wasm';
    this.isModelLoaded = true;
  }

  // TODO [Advance] Konfigurasi tone fakta yang dihasilkan
  setTone(tone) {
    const isValidTone = TONE_PRESETS.some((preset) => preset.id === tone);
    this.currentTone = isValidTone ? tone : DEFAULT_TONE;
  }

  #composePrompt(subject) {
    const instruction = toneInstructionFor(this.currentTone);
    return [
      `Write one concise and engaging fun fact in Indonesian about the vegetable "${subject}".`,
      `Tone: ${instruction}.`,
      'Use 2-3 short sentences, mention the vegetable name, avoid unsupported medical claims, and return only the fun fact.',
    ].join(' ');
  }

  // TODO [Basic] Lakukan prediksi pada elemen gambar yang diberikan dan kembalikan hasilnya
  // TODO [Basic] Tambahkan validasi untuk maksimum panjang input dan pembersihan input terhadap karakter khusus untuk mengatasi prompt injection
  // TODO [Skilled] Konfigurasikan parameter generasi berdasarkan kebutuhan
  // TODO [Advance] Implemenasikan parameter tone untuk mengatur nada fakta yang dihasilkan
  async generateFacts(vegetable, tone = this.currentTone) {
    if (!this.isReady()) {
      throw new Error('Model generatif belum siap');
    }
    if (this.isGenerating) {
      throw new Error('Sedang menghasilkan fakta lain, coba lagi sebentar');
    }

    // Sanitasi & pembatasan panjang label sebelum dijadikan bagian prompt,
    // supaya karakter aneh dari hasil deteksi tidak bisa menyisipkan instruksi baru.
    const safeSubject = sanitizePromptInput(vegetable, GENERATOR_CONFIG.maxInputLength);
    if (!safeSubject) {
      throw new Error('Nama sayuran tidak valid untuk dibuatkan fun fact');
    }

    this.setTone(tone);
    this.isGenerating = true;

    try {
      const prompt = this.#composePrompt(safeSubject);
      const output = await this.generator(prompt, { ...GENERATOR_CONFIG.generation });

      const rawText = Array.isArray(output)
        ? output[0]?.generated_text
        : output?.generated_text;
      const text = (rawText || '').trim();

      if (!text) {
        throw new Error('Model generatif menghasilkan teks kosong');
      }

      return text;
    } finally {
      this.isGenerating = false;
    }
  }

  // TODO [Basic] Periksa apakah model sudah dimuat dan siap digunakan
  isReady() {
    return Boolean(this.generator) && this.isModelLoaded;
  }
}

export default RootFactsService;
