import { getFrameSeverity } from "./debugThresholds.js";

export function createDebugFrameGraph({ canvas } = {}) {
  const context = canvas?.getContext?.("2d");

  return {
    render,
    destroy
  };

  function render(snapshot = {}) {
    if (!context || !canvas) {
      return;
    }

    const width = Number.isFinite(canvas.width) ? canvas.width : 0;
    const height = Number.isFinite(canvas.height) ? canvas.height : 0;

    if (!width || !height) {
      return;
    }

    const samples = Array.isArray(snapshot.samples) ? snapshot.samples.slice(-120) : [];
    const scaleMaxMs = getScaleMax(samples);
    const barWidth = width / 120;
    const slowSampleCount = samples.filter((sample) => {
      return getFrameSeverity(sample) !== "none";
    }).length;
    const worstSeverity = getFrameSeverity(samples.length ? Math.max(...samples) : 0);

    context.clearRect(0, 0, width, height);
    context.fillStyle = "#0d1320";
    context.fillRect(0, 0, width, height);

    samples.forEach((frameTimeMs, index) => {
      const clampedFrameTimeMs = Math.min(frameTimeMs, scaleMaxMs);
      const barHeight = (clampedFrameTimeMs / scaleMaxMs) * height;
      const x = index * barWidth;
      const y = height - barHeight;

      context.fillStyle = getBarColor(frameTimeMs);
      context.fillRect(x, y, Math.max(1, barWidth - 0.5), barHeight);
    });

    return {
      slowSampleCount,
      worstSeverity
    };
  }

  function destroy() {}
}

function getScaleMax(samples) {
  if (!samples.length) {
    return 40;
  }

  return Math.max(40, Math.min(80, Math.max(...samples)));
}

function getBarColor(frameTimeMs) {
  const severity = getFrameSeverity(frameTimeMs);

  if (severity === "severe") {
    return "#ff4f87";
  }

  if (severity === "bad") {
    return "#ff8f4f";
  }

  if (severity === "warn") {
    return "#ffd166";
  }

  return "#7df7c6";
}
