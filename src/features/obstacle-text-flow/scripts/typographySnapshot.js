export function createTypographySnapshot({
  element,
  window,
  document
} = {}) {
  const computedStyle = getComputedStyleSafe({
    element,
    window
  });
  const values = normalizeTypographyValues({
    computedStyle,
    locale: getLocale({
      element,
      document
    })
  });

  return {
    ...values,
    signature: createTypographySignature(values),
    preparationSignature: createTypographyPreparationSignature(values),
    pretextOptions: {
      whiteSpace: values.whiteSpace,
      wordBreak: values.wordBreak,
      letterSpacing: values.letterSpacingPx
    }
  };
}

function getComputedStyleSafe({
  element,
  window
}) {
  if (typeof window?.getComputedStyle === "function") {
    return window.getComputedStyle(element);
  }

  return {};
}

function normalizeTypographyValues({
  computedStyle,
  locale
}) {
  const fontFamily = normalizeText(computedStyle?.fontFamily || "sans-serif");
  const fontSize = normalizeText(computedStyle?.fontSize || "16px");
  const fontWeight = normalizeText(computedStyle?.fontWeight || "400");
  const fontStyle = normalizeText(computedStyle?.fontStyle || "normal");
  const lineHeight = normalizeText(computedStyle?.lineHeight || "normal");
  const letterSpacingPx = normalizeLetterSpacing(computedStyle?.letterSpacing);
  const whiteSpace = normalizeWhiteSpace(computedStyle?.whiteSpace);
  const wordBreak = normalizeWordBreak(computedStyle?.wordBreak);
  const direction = normalizeDirection(computedStyle?.direction);
  const normalizedLocale = normalizeText(locale || "");

  return {
    fontFamily,
    fontSize,
    fontWeight,
    fontStyle,
    lineHeight,
    letterSpacingPx,
    whiteSpace,
    wordBreak,
    direction,
    locale: normalizedLocale,
    font: `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
  };
}

function createTypographySignature(values) {
  return JSON.stringify({
    fontFamily: values.fontFamily,
    fontSize: values.fontSize,
    fontWeight: values.fontWeight,
    fontStyle: values.fontStyle,
    lineHeight: values.lineHeight,
    letterSpacingPx: values.letterSpacingPx,
    whiteSpace: values.whiteSpace,
    wordBreak: values.wordBreak,
    direction: values.direction,
    locale: values.locale
  });
}

function createTypographyPreparationSignature(values) {
  return JSON.stringify({
    fontFamily: values.fontFamily,
    fontSize: values.fontSize,
    fontWeight: values.fontWeight,
    fontStyle: values.fontStyle,
    letterSpacingPx: values.letterSpacingPx,
    whiteSpace: values.whiteSpace,
    wordBreak: values.wordBreak,
    locale: values.locale
  });
}

function normalizeLetterSpacing(letterSpacing) {
  if (!letterSpacing || letterSpacing === "normal") {
    return 0;
  }

  const parsedValue = Number.parseFloat(letterSpacing);

  if (!Number.isFinite(parsedValue)) {
    return 0;
  }

  return parsedValue;
}

function normalizeWhiteSpace(whiteSpace) {
  return whiteSpace === "pre-wrap" ? "pre-wrap" : "normal";
}

function normalizeWordBreak(wordBreak) {
  return wordBreak === "keep-all" ? "keep-all" : "normal";
}

function normalizeDirection(direction) {
  return direction === "rtl" ? "rtl" : "ltr";
}

function normalizeText(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function getLocale({
  element,
  document
}) {
  return (
    element?.lang ||
    element?.getAttribute?.("lang") ||
    document?.documentElement?.lang ||
    ""
  );
}
