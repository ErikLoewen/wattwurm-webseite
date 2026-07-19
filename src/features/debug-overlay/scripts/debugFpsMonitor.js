export function createDebugFpsMonitor({
  requestAnimationFrame = defaultRequestAnimationFrame,
  cancelAnimationFrame = defaultCancelAnimationFrame,
  now = defaultNow,
  onFrame
} = {}) {
  const frameTimes = [];

  let destroyed = false;
  let running = false;
  let frameId = null;
  let lastTimestampMs = null;
  let lastSampleAtMs = 0;

  return {
    start,
    stop,
    isRunning,
    getSnapshot,
    destroy
  };

  function start() {
    if (destroyed || running) {
      return;
    }

    running = true;
    lastTimestampMs = null;
    frameId = requestAnimationFrame(handleFrame);
  }

  function stop() {
    if (!running) {
      return;
    }

    running = false;

    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    lastTimestampMs = null;
  }

  function isRunning() {
    return running;
  }

  function getSnapshot() {
    const samples = [...frameTimes];
    const recentSamples = samples.slice(-60);
    const currentFrameTimeMs = samples.at(-1) || 0;
    const worstFrameTimeMs = recentSamples.length ? Math.max(...recentSamples) : 0;
    const averageFrameTimeMs = recentSamples.length
      ? recentSamples.reduce((sum, value) => {
        return sum + value;
      }, 0) / recentSamples.length
      : 0;

    return {
      samples,
      currentFrameTimeMs,
      currentFps: currentFrameTimeMs > 0 ? 1000 / currentFrameTimeMs : 0,
      averageFps: averageFrameTimeMs > 0 ? 1000 / averageFrameTimeMs : 0,
      worstFrameTimeMs,
      lastSampleAtMs,
      sampleCount: samples.length
    };
  }

  function destroy() {
    destroyed = true;
    stop();
  }

  function handleFrame(timestamp) {
    if (!running || destroyed) {
      return;
    }

    frameId = null;

    const nextTimestampMs = normalizeNow(timestamp, now);

    if (lastTimestampMs !== null) {
      recordFrame(nextTimestampMs - lastTimestampMs);
    }

    lastTimestampMs = nextTimestampMs;
    frameId = requestAnimationFrame(handleFrame);
    onFrame?.(getSnapshot());
  }

  function recordFrame(durationMs) {
    const nextDurationMs = normalizeDuration(durationMs);

    frameTimes.push(nextDurationMs);

    if (frameTimes.length > 120) {
      frameTimes.shift();
    }

    lastSampleAtMs = now();
  }
}

function normalizeNow(timestamp, fallbackNow) {
  if (Number.isFinite(timestamp)) {
    return timestamp;
  }

  return fallbackNow();
}

function normalizeDuration(durationMs) {
  if (!Number.isFinite(durationMs) || durationMs < 0) {
    return 0;
  }

  return durationMs;
}

function defaultRequestAnimationFrame(callback) {
  return setTimeout(() => {
    callback(defaultNow());
  }, 16);
}

function defaultCancelAnimationFrame(frameId) {
  clearTimeout(frameId);
}

function defaultNow() {
  if (typeof globalThis.window?.performance?.now === "function") {
    return globalThis.window.performance.now();
  }

  return Date.now();
}
