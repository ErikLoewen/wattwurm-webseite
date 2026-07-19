import { normalizeRect, unionRects } from "../../../core/spatial/rectUtils.js";

export const EDITABLE_TEXT_RECT_INSETS = {
  // Positive values move inward. Negative values expand outward.
  selection: {
    top: 0,
    right: 0,
    bottom: -80,
    left: 0
  },
  render: {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0
  }
};

export function getEditableElementRect(element, options = {}) {
  if (!hasRectReader(element)) {
    return null;
  }

  const elementRect = normalizeRect(element.getBoundingClientRect());
  const profile = getRectProfile(options.profile);

  if (!elementRect) {
    return null;
  }

  if (!isTextElement(element)) {
    return elementRect;
  }

  const textMeasurement = getTextContentMeasurement(element);
  const textRect = getTextRectForProfile({
    element,
    textMeasurement,
    profile
  });
  const baseRect = textRect || elementRect;
  const overflowRect = getScrollOverflowRect(element, baseRect);
  const combinedRect = unionRects(baseRect, overflowRect) || baseRect;
  const insetRect = applyTextInsets({
    rect: combinedRect,
    profile,
    hasMeasuredTextRect: Boolean(textMeasurement?.rect)
  });

  return insetRect || combinedRect;
}

function getTextContentMeasurement(element) {
  const range = createTextRange(element);

  if (
    !range ||
    typeof range.getBoundingClientRect !== "function"
  ) {
    return null;
  }

  const rect = normalizeRect(range.getBoundingClientRect());

  if (!rect) {
    return null;
  }

  return {
    rect,
    lineCount: getRangeLineCount(range)
  };
}

function getTextRectForProfile({
  element,
  textMeasurement,
  profile
}) {
  if (profile !== "selection") {
    return textMeasurement?.rect || null;
  }

  return getBaselineRect(element, textMeasurement);
}

function getBaselineRect(element, textMeasurement) {
  const textRect = textMeasurement?.rect || null;

  if (!textRect || textMeasurement.lineCount !== 1) {
    return textRect;
  }

  const textAscent = measureTextAscent(element) * getEditableScale(element, "--editable-scale-y");

  if (
    !Number.isFinite(textAscent) ||
    textAscent <= 0 ||
    textAscent >= textRect.height
  ) {
    return textRect;
  }

  return normalizeRect({
    left: textRect.left,
    top: textRect.top,
    width: textRect.width,
    height: textAscent
  });
}

function applyTextInsets({
  rect,
  profile,
  hasMeasuredTextRect
}) {
  if (!rect || !hasMeasuredTextRect) {
    return rect;
  }

  const insets = EDITABLE_TEXT_RECT_INSETS[profile] || EDITABLE_TEXT_RECT_INSETS.selection;

  return normalizeRect({
    left: rect.left + insets.left,
    top: rect.top + insets.top,
    width: rect.width - insets.left - insets.right,
    height: rect.height - insets.top - insets.bottom
  }) || rect;
}

function getScrollOverflowRect(element, elementRect) {
  const overflowWidth = getOverflowSize(
    element.scrollWidth,
    element.clientWidth,
    elementRect.width
  );

  if (!overflowWidth) {
    return null;
  }

  return normalizeRect({
    left: elementRect.left,
    top: elementRect.top,
    width: elementRect.width + overflowWidth,
    height: elementRect.height
  });
}

function createTextRange(element) {
  const documentNode = element?.ownerDocument || globalThis.document;

  if (
    !documentNode ||
    typeof documentNode.createRange !== "function" ||
    !String(element?.textContent || "").trim()
  ) {
    return null;
  }

  const range = documentNode.createRange();

  if (typeof range.selectNodeContents !== "function") {
    return null;
  }

  range.selectNodeContents(element);

  return range;
}

function getRangeLineCount(range) {
  if (typeof range?.getClientRects !== "function") {
    return 1;
  }

  const rects = range.getClientRects();

  if (!Number.isFinite(rects?.length) || rects.length < 1) {
    return 1;
  }

  return rects.length;
}

function measureTextAscent(element) {
  const text = String(element?.textContent || "");

  if (!text.trim()) {
    return 0;
  }

  const context = getTextMeasureContext(element?.ownerDocument || globalThis.document);
  const computedStyle = getComputedStyleSafe(element);
  const font = getCanvasFont(computedStyle);

  if (!context || !font) {
    return 0;
  }

  context.font = font;

  const metrics = context.measureText?.(text);
  const textAscent = Number(metrics?.actualBoundingBoxAscent);

  if (!Number.isFinite(textAscent)) {
    return 0;
  }

  return textAscent;
}

function getTextMeasureContext(documentNode) {
  const canvas = documentNode?.createElement?.("canvas");
  const context = canvas?.getContext?.("2d");

  if (!context || typeof context.measureText !== "function") {
    return null;
  }

  return context;
}

function getComputedStyleSafe(element) {
  const windowNode = element?.ownerDocument?.defaultView || globalThis.window;

  if (typeof windowNode?.getComputedStyle !== "function") {
    return null;
  }

  return windowNode.getComputedStyle(element);
}

function getEditableScale(element, propertyName) {
  const computedStyle = getComputedStyleSafe(element);
  const scaleValue = computedStyle?.getPropertyValue?.(propertyName)?.trim?.() || "";
  const parsedScale = Number.parseFloat(scaleValue);

  if (!Number.isFinite(parsedScale) || parsedScale <= 0) {
    return 1;
  }

  return parsedScale;
}

function getCanvasFont(computedStyle) {
  if (!computedStyle) {
    return "";
  }

  if (typeof computedStyle.font === "string" && computedStyle.font) {
    return computedStyle.font;
  }

  const fontSize = computedStyle.fontSize || "";
  const fontFamily = computedStyle.fontFamily || "";

  if (!fontSize || !fontFamily) {
    return "";
  }

  const fontStyle = computedStyle.fontStyle || "normal";
  const fontWeight = computedStyle.fontWeight || "400";

  return `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
}

function getRectProfile(profile) {
  if (profile === "render") {
    return "render";
  }

  return "selection";
}

function getOverflowSize(totalSize, visibleSize, currentSize = 0) {
  if (
    !Number.isFinite(totalSize) ||
    !Number.isFinite(visibleSize) ||
    !Number.isFinite(currentSize)
  ) {
    return 0;
  }

  return Math.max(0, totalSize - Math.max(visibleSize, currentSize));
}

function hasRectReader(element) {
  return Boolean(
    element &&
    typeof element === "object" &&
    typeof element.getBoundingClientRect === "function"
  );
}

function isTextElement(element) {
  return element?.dataset?.editableKind === "text";
}
