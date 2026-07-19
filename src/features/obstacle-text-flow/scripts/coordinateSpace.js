import {
  expandRect,
  normalizeRect,
  rectsOverlap
} from "../../../core/spatial/index.js";

export {
  expandRect,
  normalizeRect,
  rectsOverlap
};

export function convertViewportRectToContainerLocal({
  containerRect,
  rect
} = {}) {
  const normalizedContainerRect = normalizeRect(containerRect);
  const normalizedRect = normalizeRect(rect);

  if (!normalizedContainerRect || !normalizedRect) {
    return null;
  }

  return normalizeRect({
    left: normalizedRect.left - normalizedContainerRect.left,
    top: normalizedRect.top - normalizedContainerRect.top,
    width: normalizedRect.width,
    height: normalizedRect.height
  });
}

export function rectSignature(rect) {
  const normalizedRect = normalizeRect(rect);

  if (!normalizedRect) {
    return "";
  }

  return [
    normalizedRect.left,
    normalizedRect.top,
    normalizedRect.width,
    normalizedRect.height
  ].join(",");
}
