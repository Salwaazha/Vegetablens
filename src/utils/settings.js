export const SCAN_SETTINGS = Object.freeze({
  confidenceThreshold: 70,
  targetImageSize: 224,
});

export const TONE_PRESETS = Object.freeze([
  { id: 'normal', label: 'Normal', instruction: 'clear, friendly, and informative' },
  { id: 'funny', label: 'Lucu', instruction: 'playful and light-hearted, but still factually accurate' },
  { id: 'professional', label: 'Profesional', instruction: 'formal, educational, and concise' },
  { id: 'casual', label: 'Santai', instruction: 'relaxed and conversational' },
]);

export const DEFAULT_TONE = 'normal';

export const NARRATOR_SETTINGS = Object.freeze({
  modelId: 'Xenova/LaMini-Flan-T5-77M',
  dtype: 'q4',
  generation: Object.freeze({
    temperature: 0.7,
    max_new_tokens: 100,
    top_p: 0.9,
    do_sample: true,
  }),
});

export function toneInstructionFor(toneId) {
  const preset = TONE_PRESETS.find((entry) => entry.id === toneId);
  return (preset || TONE_PRESETS[0]).instruction;
}

export function passesConfidenceGate(result) {
  return Boolean(result) && result.confidence >= SCAN_SETTINGS.confidenceThreshold;
}
