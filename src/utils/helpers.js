export function reportIssue(context, error) {
  console.error(`[SayurLens] ${context}:`, error);
}

export function supportsWebGPU() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function looksLikeValidMetadata(metadata) {
  return Boolean(metadata) && Array.isArray(metadata.labels) && metadata.labels.length > 0;
}

const CAMERA_ERROR_MESSAGES = Object.freeze({
  NotAllowedError: 'Izin kamera ditolak. Aktifkan akses kamera di pengaturan browser.',
  NotFoundError: 'Tidak ada kamera yang ditemukan pada perangkat ini.',
  NotReadableError: 'Kamera sedang dipakai oleh aplikasi lain.',
});

export function describeCameraError(error) {
  return CAMERA_ERROR_MESSAGES[error?.name] || 'Kamera gagal diaktifkan.';
}
