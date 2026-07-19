import {
  getFlushSeverity,
  getFrameSeverity,
  HEAVY_PAIR_CHECKS,
  HEAVY_RECT_READS
} from "./debugThresholds.js";

export function createDebugWarningsState({
  now = defaultNow
} = {}) {
  let previousMetrics = makeMetricSnapshot();
  let lastSpikeAtMs = 0;
  let lastSpikeFrameTimeMs = 0;
  let lastSlowFlushDurationMs = 0;
  let lastSlowFlushSeverity = "none";
  let lastHeavyReason = "none";

  return {
    update
  };

  function update({
    fps = {},
    spatialMetrics = {}
  } = {}) {
    const currentMetrics = normalizeMetrics(spatialMetrics);
    const metricDelta = getMetricDelta(previousMetrics, currentMetrics);
    const currentFrameTimeMs = normalizePositive(fps.currentFrameTimeMs);
    const frameSeverity = getFrameSeverity(currentFrameTimeMs);
    const flushSeverity = metricDelta.flushCount > 0
      ? getFlushSeverity(currentMetrics.lastFlushDurationMs)
      : "none";

    if (frameSeverity !== "none") {
      lastSpikeAtMs = normalizePositive(fps.lastSampleAtMs) || now();
      lastSpikeFrameTimeMs = currentFrameTimeMs;
    }

    if (flushSeverity !== "none") {
      lastSlowFlushDurationMs = currentMetrics.lastFlushDurationMs;
      lastSlowFlushSeverity = flushSeverity;
    }

    const nextHeavyReason = buildHeavyReason({
      metricDelta,
      flushDurationMs: metricDelta.flushCount > 0 ? currentMetrics.lastFlushDurationMs : 0
    });

    if (nextHeavyReason) {
      lastHeavyReason = nextHeavyReason;
    }

    previousMetrics = currentMetrics;

    const worstSpikeFrameTimeMs = getWorstFrameTimeMs(fps.samples);

    return {
      frameSeverity,
      frameWarning: formatFrameWarning(currentFrameTimeMs, frameSeverity),
      lastSpikeAtMs,
      lastSpikeFrameTimeMs,
      worstSpikeFrameTimeMs,
      worstSpikeSeverity: getFrameSeverity(worstSpikeFrameTimeMs),
      flushSeverity,
      lastSlowFlushDurationMs,
      lastSlowFlushSeverity,
      lastHeavyReason,
      pairCheckDelta: metricDelta.pairCheckCount,
      rectReadDelta: metricDelta.rectReadCount
    };
  }
}

function buildHeavyReason({
  metricDelta,
  flushDurationMs
}) {
  const reasons = [];
  const flushSeverity = getFlushSeverity(flushDurationMs);

  if (flushSeverity !== "none") {
    reasons.push({
      priority: flushSeverity === "severe" ? 3 : 2,
      text: `flush ${flushDurationMs.toFixed(1)} ms`
    });
  }

  if (metricDelta.pairCheckCount >= HEAVY_PAIR_CHECKS) {
    reasons.push({
      priority: 2,
      text: `pair checks +${metricDelta.pairCheckCount}`
    });
  }

  if (metricDelta.rectReadCount >= HEAVY_RECT_READS) {
    reasons.push({
      priority: 1,
      text: `rect reads +${metricDelta.rectReadCount}`
    });
  }

  if (!reasons.length) {
    return "";
  }

  reasons.sort((firstReason, secondReason) => {
    return secondReason.priority - firstReason.priority;
  });

  return reasons[0].text;
}

function formatFrameWarning(frameTimeMs, severity) {
  if (severity === "none") {
    return "none";
  }

  return `${severity} ${frameTimeMs.toFixed(1)} ms`;
}

function getWorstFrameTimeMs(samples) {
  const nextSamples = Array.isArray(samples) ? samples : [];

  if (!nextSamples.length) {
    return 0;
  }

  return Math.max(...nextSamples);
}

function getMetricDelta(previousMetrics, nextMetrics) {
  return {
    flushCount: getCountDelta(previousMetrics.flushCount, nextMetrics.flushCount),
    pairCheckCount: getCountDelta(previousMetrics.pairCheckCount, nextMetrics.pairCheckCount),
    rectReadCount: getCountDelta(previousMetrics.rectReadCount, nextMetrics.rectReadCount)
  };
}

function getCountDelta(previousValue, nextValue) {
  const delta = normalizePositive(nextValue) - normalizePositive(previousValue);

  return delta > 0 ? delta : 0;
}

function normalizeMetrics(metrics = {}) {
  const nextMetrics = metrics && typeof metrics === "object" ? metrics : {};

  return {
    flushCount: normalizePositive(nextMetrics.flushCount),
    pairCheckCount: normalizePositive(nextMetrics.pairCheckCount),
    rectReadCount: normalizePositive(nextMetrics.rectReadCount),
    lastFlushDurationMs: normalizePositive(nextMetrics.lastFlushDurationMs)
  };
}

function makeMetricSnapshot() {
  return {
    flushCount: 0,
    pairCheckCount: 0,
    rectReadCount: 0,
    lastFlushDurationMs: 0
  };
}

function normalizePositive(value) {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }

  return value;
}

function defaultNow() {
  if (typeof globalThis.window?.performance?.now === "function") {
    return globalThis.window.performance.now();
  }

  return Date.now();
}
