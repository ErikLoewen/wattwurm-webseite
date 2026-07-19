export function createDebugWarningsView({ fields } = {}) {
  return {
    render
  };

  function render(warnings = {}) {
    setField(fields?.frameWarning, warnings.frameWarning || "none", warnings.frameSeverity);
    setField(fields?.lastSpikeAt, formatTime(warnings.lastSpikeAtMs));
    setField(fields?.worstSpike120, formatWorstSpike(warnings));
    setField(
      fields?.lastSlowFlush,
      formatFlush(warnings.lastSlowFlushDurationMs),
      warnings.lastSlowFlushSeverity || warnings.flushSeverity
    );
    setField(fields?.heavyReason, warnings.lastHeavyReason || "none");
  }
}

function setField(element, value, severity = "") {
  if (!element) {
    return;
  }

  element.textContent = value;

  if (severity) {
    element.dataset.debugSeverity = severity;
    return;
  }

  delete element.dataset.debugSeverity;
}

function formatTime(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return "none";
  }

  return `t+${value.toFixed(1)} ms`;
}

function formatWorstSpike(warnings) {
  const worstSpikeFrameTimeMs = warnings?.worstSpikeFrameTimeMs;
  const worstSpikeSeverity = warnings?.worstSpikeSeverity;

  if (!Number.isFinite(worstSpikeFrameTimeMs) || worstSpikeFrameTimeMs <= 0) {
    return "none";
  }

  if (!worstSpikeSeverity || worstSpikeSeverity === "none") {
    return `${worstSpikeFrameTimeMs.toFixed(1)} ms`;
  }

  return `${worstSpikeFrameTimeMs.toFixed(1)} ms (${worstSpikeSeverity})`;
}

function formatFlush(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return "none";
  }

  return `${value.toFixed(1)} ms`;
}
