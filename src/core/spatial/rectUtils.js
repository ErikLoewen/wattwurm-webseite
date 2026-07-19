export function normalizeRect(rect) {
  if (!rect || typeof rect !== "object") {
    return null;
  }

  const left = getRectNumber(rect, "left", "x");
  const top = getRectNumber(rect, "top", "y");
  const width = getSizeNumber(rect, "width", "right", left);
  const height = getSizeNumber(rect, "height", "bottom", top);

  if (
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 0 ||
    height < 0
  ) {
    return null;
  }

  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height
  };
}

export function isValidRect(rect) {
  const normalizedRect = normalizeRect(rect);

  return Boolean(normalizedRect && normalizedRect.width > 0 && normalizedRect.height > 0);
}

export function rectsOverlap(firstRect, secondRect) {
  const first = normalizeRect(firstRect);
  const second = normalizeRect(secondRect);

  if (!first || !second) {
    return false;
  }

  return (
    first.left < second.right &&
    first.right > second.left &&
    first.top < second.bottom &&
    first.bottom > second.top
  );
}

export function getOverlapRect(firstRect, secondRect) {
  const first = normalizeRect(firstRect);
  const second = normalizeRect(secondRect);

  if (!first || !second) {
    return null;
  }

  const left = Math.max(first.left, second.left);
  const top = Math.max(first.top, second.top);
  const right = Math.min(first.right, second.right);
  const bottom = Math.min(first.bottom, second.bottom);

  if (right <= left || bottom <= top) {
    return null;
  }

  return normalizeRect({
    left,
    top,
    width: right - left,
    height: bottom - top
  });
}

export function expandRect(rect, padding = 0) {
  const normalizedRect = normalizeRect(rect);

  if (!normalizedRect) {
    return null;
  }

  const normalizedPadding = normalizePadding(padding);

  if (!normalizedPadding) {
    return null;
  }

  return normalizeRect({
    left: normalizedRect.left - normalizedPadding.left,
    top: normalizedRect.top - normalizedPadding.top,
    width: normalizedRect.width + normalizedPadding.left + normalizedPadding.right,
    height: normalizedRect.height + normalizedPadding.top + normalizedPadding.bottom
  });
}

export function unionRects(...inputRects) {
  const rects = flattenRectInputs(inputRects)
    .map((rect) => normalizeRect(rect))
    .filter(Boolean);

  if (!rects.length) {
    return null;
  }

  let left = rects[0].left;
  let top = rects[0].top;
  let right = rects[0].right;
  let bottom = rects[0].bottom;

  rects.slice(1).forEach((rect) => {
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  });

  return normalizeRect({
    left,
    top,
    width: right - left,
    height: bottom - top
  });
}

export function rectEquals(firstRect, secondRect) {
  const first = normalizeRect(firstRect);
  const second = normalizeRect(secondRect);

  if (!first || !second) {
    return first === second;
  }

  return (
    first.left === second.left &&
    first.top === second.top &&
    first.width === second.width &&
    first.height === second.height
  );
}

function getRectNumber(rect, primaryKey, fallbackKey) {
  if (Number.isFinite(rect[primaryKey])) {
    return rect[primaryKey];
  }

  if (Number.isFinite(rect[fallbackKey])) {
    return rect[fallbackKey];
  }

  return NaN;
}

function getSizeNumber(rect, sizeKey, edgeKey, startValue) {
  if (Number.isFinite(rect[sizeKey])) {
    return rect[sizeKey];
  }

  if (Number.isFinite(rect[edgeKey]) && Number.isFinite(startValue)) {
    return rect[edgeKey] - startValue;
  }

  return NaN;
}

function normalizePadding(padding) {
  if (Number.isFinite(padding)) {
    return {
      top: padding,
      right: padding,
      bottom: padding,
      left: padding
    };
  }

  if (!padding || typeof padding !== "object") {
    return null;
  }

  const top = Number.isFinite(padding.top) ? padding.top : 0;
  const right = Number.isFinite(padding.right) ? padding.right : 0;
  const bottom = Number.isFinite(padding.bottom) ? padding.bottom : 0;
  const left = Number.isFinite(padding.left) ? padding.left : 0;

  return {
    top,
    right,
    bottom,
    left
  };
}

function flattenRectInputs(inputRects) {
  if (inputRects.length === 1 && Array.isArray(inputRects[0])) {
    return inputRects[0];
  }

  return inputRects;
}
