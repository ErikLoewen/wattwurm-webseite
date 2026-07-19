export function createDebugStatsView({ fields } = {}) {
  return {
    render
  };

  function render({
    fps = {},
    spatialMetrics = {}
  } = {}) {
    setField(fields?.currentFps, formatFps(fps.currentFps));
    setField(fields?.currentFrameTime, formatMs(fps.currentFrameTimeMs));
    setField(fields?.averageFps, formatFps(fps.averageFps));
    setField(fields?.worstFrameTime, formatMs(fps.worstFrameTimeMs));
    setField(fields?.flushCount, formatCount(spatialMetrics.flushCount));
    setField(fields?.dirtyItemCount, formatCount(spatialMetrics.lastDirtyItemCount));
    setField(fields?.rectReadCount, formatCount(spatialMetrics.rectReadCount));
    setField(fields?.invalidRectCount, formatCount(spatialMetrics.invalidRectCount));
    setField(fields?.ruleCheckCount, formatCount(spatialMetrics.ruleCheckCount));
    setField(fields?.pairCheckCount, formatCount(spatialMetrics.pairCheckCount));
    setField(fields?.relationEnterCount, formatCount(spatialMetrics.relationEnterCount));
    setField(fields?.relationUpdateCount, formatCount(spatialMetrics.relationUpdateCount));
    setField(fields?.relationLeaveCount, formatCount(spatialMetrics.relationLeaveCount));
  }
}

function setField(element, value) {
  if (!element) {
    return;
  }

  element.textContent = value;
}

function formatFps(value) {
  return formatDecimal(value);
}

function formatMs(value) {
  return `${formatDecimal(value)} ms`;
}

function formatCount(value) {
  if (!Number.isFinite(value) || value < 0) {
    return "0";
  }

  return String(Math.round(value));
}

function formatDecimal(value) {
  if (!Number.isFinite(value) || value < 0) {
    return "0.0";
  }

  return value.toFixed(1);
}
