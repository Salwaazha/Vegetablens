const APP_CONFIG = {
  detectionConfidenceThreshold: 70,
  analyzingDelay: 2000,
  factsGenerationDelay: 2000,
  detectionRetryInterval: 100,
};

const UI_CONFIG = {
  animationDuration: 300,
  fadeAnimation: 'fadeIn 0.5s ease-out forwards',
  confidenceThresholds: {
    excellent: 90,
    good: 80,
  },
  factsCardOpacity: {
    loading: 0.6,
    normal: 1.0,
  },
};

// Konfigurasi default kamera: resolusi target & FPS awal.
// facingMode "environment" = kamera belakang, "user" = kamera depan.
const CAMERA_CONFIG = {
  defaultFps: 30,
  minFps: 15,
  maxFps: 60,
  idealWidth: 1280,
  idealHeight: 720,
  facingModes: {
    default: 'environment',
    front: 'user',
  },
};

// Lokasi model klasifikasi TensorFlow.js (Teachable Machine) & metadata labelnya.
const MODEL_CONFIG = {
  modelUrl: '/model/model.json',
  metadataUrl: '/model/metadata.json',
  defaultImageSize: 224,
};

// Konfigurasi model generatif (Transformers.js) untuk Fun Fact.
const GENERATOR_CONFIG = {
  modelId: 'Xenova/LaMini-Flan-T5-77M',
  dtype: 'q4',
  generation: {
    temperature: 0.7,
    max_new_tokens: 100,
    top_p: 0.9,
    do_sample: true,
  },
  maxInputLength: 60,
};

// Preset persona/gaya bahasa untuk fakta yang dihasilkan AI.
const TONE_PRESETS = [
  { id: 'normal', label: 'Normal', instruction: 'clear, friendly, and informative' },
  { id: 'funny', label: 'Lucu', instruction: 'playful and light-hearted, but still factually accurate' },
  { id: 'professional', label: 'Profesional', instruction: 'formal, educational, and concise' },
  { id: 'casual', label: 'Santai', instruction: 'relaxed and conversational' },
];

const DEFAULT_TONE = 'normal';

export {
  APP_CONFIG,
  UI_CONFIG,
  CAMERA_CONFIG,
  MODEL_CONFIG,
  GENERATOR_CONFIG,
  TONE_PRESETS,
  DEFAULT_TONE,
};
