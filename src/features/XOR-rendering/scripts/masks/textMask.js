import { isValidRect } from "../../../../core/spatial/rectUtils.js";
import { createMaskCanvas } from "../utils/canvasUtils.js";

const MIN_TEXT_MASK_PADDING = 8;
const MAX_TEXT_MASK_PADDING = 64;

export function createTextMask({
  element,
  elementRect,
  rootRect,
  pixelRatio
}) {
  const nextElementRect = elementRect || element.getBoundingClientRect();

  if (!isValidRect(nextElementRect)) {
    return null;
  }

  const computedStyle = window.getComputedStyle(element);
  const text = element.textContent.trim();
  const textMaskPadding = getTextMaskPadding(computedStyle);

  if (!text) {
    return null;
  }

  const maskCanvas = createMaskCanvas({
    widthCss: nextElementRect.width + textMaskPadding * 2,
    heightCss: nextElementRect.height + textMaskPadding * 2,
    pixelRatio
  });

  if (!maskCanvas) {
    return null;
  }

  const maskContext = maskCanvas.getContext("2d");

  if (!maskContext) {
    return null;
  }

  drawTextIntoMask({
    maskContext,
    computedStyle,
    text,
    textMaskPadding,
    pixelRatio
  });

  return {
    imageData: maskContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height),
    leftPx: Math.round((nextElementRect.left - rootRect.left - textMaskPadding) * pixelRatio),
    topPx: Math.round((nextElementRect.top - rootRect.top - textMaskPadding) * pixelRatio)
  };
}

function drawTextIntoMask({
  maskContext,
  computedStyle,
  text,
  textMaskPadding,
  pixelRatio
}) {
  const scaleX = getScaleValue(computedStyle, "--editable-scale-x");
  const scaleY = getScaleValue(computedStyle, "--editable-scale-y");

  maskContext.save();
  applyCanvasTextStyle(maskContext, computedStyle);

  maskContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  maskContext.translate(textMaskPadding, textMaskPadding);
  maskContext.scale(scaleX, scaleY);

  maskContext.fillStyle = "black";
  maskContext.textBaseline = "top";
  maskContext.fillText(text, 0, 0);

  maskContext.restore();
}

function getCanvasFont(computedStyle) {
  const fontStyle = computedStyle.fontStyle || "normal";
  const fontWeight = computedStyle.fontWeight || "400";
  const fontSize = computedStyle.fontSize || "16px";
  const fontFamily = computedStyle.fontFamily || "sans-serif";

  return `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
}

export function applyCanvasTextStyle(context, computedStyle) {
  context.font = getCanvasFont(computedStyle);

  setOptionalCanvasTextStyle(
    context,
    "letterSpacing",
    computedStyle?.letterSpacing || "0px"
  );
  setOptionalCanvasTextStyle(
    context,
    "fontKerning",
    computedStyle?.fontKerning || "auto"
  );
  setOptionalCanvasTextStyle(
    context,
    "fontStretch",
    normalizeCanvasFontStretch(computedStyle?.fontStretch)
  );
  setOptionalCanvasTextStyle(
    context,
    "wordSpacing",
    computedStyle?.wordSpacing || "0px"
  );
  setOptionalCanvasTextStyle(
    context,
    "textRendering",
    computedStyle?.textRendering || "auto"
  );
}

function getScaleValue(computedStyle, propertyName) {
  const value = computedStyle.getPropertyValue(propertyName);

  if (!value) {
    return 1;
  }

  const parsedValue = parseFloat(value);

  if (Number.isNaN(parsedValue)) {
    return 1;
  }

  return parsedValue;
}

export function getTextMaskPadding(computedStyle) {
  const fontSize = parseFontSize(computedStyle?.fontSize);

  if (!fontSize) {
    return MIN_TEXT_MASK_PADDING;
  }

  return clampNumber(
    Math.round(fontSize * 0.14),
    MIN_TEXT_MASK_PADDING,
    MAX_TEXT_MASK_PADDING
  );
}

function parseFontSize(fontSizeText) {
  const parsedValue = parseFloat(fontSizeText || "");

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    return 0;
  }

  return parsedValue;
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function setOptionalCanvasTextStyle(context, propertyName, value) {
  if (!(propertyName in context) || !value) {
    return;
  }

  context[propertyName] = value;
}

function normalizeCanvasFontStretch(fontStretch) {
  if (!fontStretch || fontStretch === "100%") {
    return "normal";
  }

  return fontStretch;
}
