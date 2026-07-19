import { isValidRect } from "../../../../core/spatial/rectUtils.js";

export function createSafeOutputImageData({
  context,
  canvas,
  rootRect
}) {
  if (!isValidRect(rootRect)) {
    return null;
  }

  ensureCanvasSize({
    canvas,
    rootRect
  });

  const width = Math.floor(canvas.width);
  const height = Math.floor(canvas.height);

  if (!isPositiveFiniteNumber(width) || !isPositiveFiniteNumber(height)) {
    return null;
  }

  try {
    return context.createImageData(width, height);
  } catch (error) {
    console.warn("XOR render skipped. Invalid canvas size.", {
      width,
      height,
      error
    });

    return null;
  }
}

export function createMaskCanvas({
  widthCss,
  heightCss,
  pixelRatio
}) {
  if (!isPositiveFiniteNumber(widthCss) || !isPositiveFiniteNumber(heightCss)) {
    return null;
  }

  if (!isPositiveFiniteNumber(pixelRatio)) {
    return null;
  }

  const canvas = document.createElement("canvas");

  canvas.width = Math.max(1, Math.ceil(widthCss * pixelRatio));
  canvas.height = Math.max(1, Math.ceil(heightCss * pixelRatio));

  if (!canvas.width || !canvas.height) {
    return null;
  }

  return canvas;
}

function ensureCanvasSize({
  canvas,
  rootRect
}) {
  const currentWidth = Math.floor(canvas.width);
  const currentHeight = Math.floor(canvas.height);

  if (currentWidth > 0 && currentHeight > 0) {
    return;
  }

  canvas.width = Math.max(1, Math.round(rootRect.width));
  canvas.height = Math.max(1, Math.round(rootRect.height));
}

function isPositiveFiniteNumber(value) {
  return Number.isFinite(value) && value > 0;
}
