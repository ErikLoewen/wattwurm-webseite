export const FRAME_WARN_MS = 16.7;
export const FRAME_BAD_MS = 33.3;
export const FRAME_SEVERE_MS = 50;

export const FLUSH_WARN_MS = 4;
export const FLUSH_SEVERE_MS = 8;

export const HEAVY_PAIR_CHECKS = 100;
export const HEAVY_RECT_READS = 40;

export function getFrameSeverity(frameTimeMs) {
  if (!Number.isFinite(frameTimeMs) || frameTimeMs <= 0) {
    return "none";
  }

  if (frameTimeMs > FRAME_SEVERE_MS) {
    return "severe";
  }

  if (frameTimeMs > FRAME_BAD_MS) {
    return "bad";
  }

  if (frameTimeMs > FRAME_WARN_MS) {
    return "warn";
  }

  return "none";
}

export function getFlushSeverity(flushDurationMs) {
  if (!Number.isFinite(flushDurationMs) || flushDurationMs <= 0) {
    return "none";
  }

  if (flushDurationMs > FLUSH_SEVERE_MS) {
    return "severe";
  }

  if (flushDurationMs > FLUSH_WARN_MS) {
    return "warn";
  }

  return "none";
}
