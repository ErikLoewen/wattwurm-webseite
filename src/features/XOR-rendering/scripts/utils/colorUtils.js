export function getElementTextColor(element) {
  const computedStyle = window.getComputedStyle(element);
  const configuredFillColor = computedStyle
    .getPropertyValue("--canvas-fill")
    .trim();
  const configuredStrokeColor = computedStyle
    .getPropertyValue("--canvas-stroke")
    .trim();

  if (isVisibleColor(configuredFillColor)) {
    return parseCssColor(configuredFillColor);
  }

  if (isVisibleColor(configuredStrokeColor)) {
    return parseCssColor(configuredStrokeColor);
  }

  if (isVisibleColor(computedStyle.color)) {
    return parseCssColor(computedStyle.color);
  }

  return createWhiteColor();
}

export function getSelectionUiColor({
  selectionBoxElement,
  selectedElement
}) {
  if (isTextElement(selectedElement)) {
    return getElementTextColor(selectedElement);
  }

  const computedStyle = window.getComputedStyle(selectionBoxElement);

  const configuredColor = computedStyle
    .getPropertyValue("--xor-selection-border-color")
    .trim();

  if (configuredColor && configuredColor !== "auto") {
    return parseCssColor(configuredColor);
  }

  return parseCssColor("white");
}

export function parseCssColor(colorText) {
  const normalizedColor = normalizeCssColor(colorText);

  if (normalizedColor.startsWith("#")) {
    return parseHexColor(normalizedColor);
  }

  if (normalizedColor.startsWith("rgb")) {
    return parseRgbColor(normalizedColor);
  }

  return createWhiteColor();
}

function normalizeCssColor(colorText) {
  const parserCanvas = document.createElement("canvas");
  const parserContext = parserCanvas.getContext("2d");

  if (!parserContext) {
    return "rgb(255, 255, 255)";
  }

  parserContext.fillStyle = "rgb(255, 255, 255)";
  parserContext.fillStyle = colorText;

  return parserContext.fillStyle;
}

function parseHexColor(hexColor) {
  const cleanHex = hexColor.replace("#", "");

  if (cleanHex.length === 3) {
    return {
      red: parseInt(cleanHex[0] + cleanHex[0], 16),
      green: parseInt(cleanHex[1] + cleanHex[1], 16),
      blue: parseInt(cleanHex[2] + cleanHex[2], 16)
    };
  }

  if (cleanHex.length !== 6) {
    return createWhiteColor();
  }

  return {
    red: parseInt(cleanHex.slice(0, 2), 16),
    green: parseInt(cleanHex.slice(2, 4), 16),
    blue: parseInt(cleanHex.slice(4, 6), 16)
  };
}

function parseRgbColor(rgbColor) {
  const values = rgbColor
    .replace("rgba", "")
    .replace("rgb", "")
    .replace("(", "")
    .replace(")", "")
    .split(",")
    .map((value) => parseFloat(value.trim()));

  return {
    red: Number.isFinite(values[0]) ? values[0] : 255,
    green: Number.isFinite(values[1]) ? values[1] : 255,
    blue: Number.isFinite(values[2]) ? values[2] : 255
  };
}

function isTextElement(element) {
  if (!(element instanceof Element)) {
    return false;
  }

  return element.dataset.editableKind === "text";
}

function isVisibleColor(colorText) {
  const normalizedColor = String(colorText || "")
    .trim()
    .toLowerCase();

  if (!normalizedColor || normalizedColor === "transparent") {
    return false;
  }

  return !/^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\)$/.test(normalizedColor);
}

function createWhiteColor() {
  return {
    red: 255,
    green: 255,
    blue: 255
  };
}
