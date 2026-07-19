import { createSafeOutputImageData } from "./utils/canvasUtils.js";
import { getElementTextColor } from "./utils/colorUtils.js";
import { compositeMaskIntoOutput } from "./utils/pixelCompositor.js";
import { createTextMask } from "./masks/textMask.js";
import { createSelectionUiMask } from "./masks/selectionUiMask.js";

export function renderXorText({
  canvas,
  rootRect,
  textItems,
  selectionUi,
  selectedElement
}) {
  const context = canvas.getContext("2d");

  if (!context) {
    return false;
  }

  const outputImageData = createSafeOutputImageData({
    context,
    canvas,
    rootRect
  });

  if (!outputImageData) {
    return false;
  }

  const pixelRatio = canvas.width / rootRect.width;

  context.clearRect(0, 0, canvas.width, canvas.height);

  textItems.forEach((item) => {
    const textMask = createTextMask({
      element: item.element,
      elementRect: item.rect,
      rootRect,
      pixelRatio
    });

    if (!textMask) {
      return;
    }

    compositeMaskIntoOutput({
      outputImageData,
      maskImageData: textMask.imageData,
      leftPx: textMask.leftPx,
      topPx: textMask.topPx,
      color: getElementTextColor(item.element)
    });
  });

  const selectionUiMask = createSelectionUiMask({
    selectionBoxElement: selectionUi?.element || null,
    selectionRect: selectionUi?.rect || null,
    selectedElement,
    rootRect,
    pixelRatio
  });

  if (selectionUiMask) {
    compositeMaskIntoOutput({
      outputImageData,
      maskImageData: selectionUiMask.imageData,
      leftPx: selectionUiMask.leftPx,
      topPx: selectionUiMask.topPx,
      color: selectionUiMask.color
    });
  }

  context.putImageData(outputImageData, 0, 0);

  return true;
}
