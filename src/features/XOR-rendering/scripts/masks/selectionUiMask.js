import { isValidRect } from "../../../../core/spatial/rectUtils.js";
import { createMaskCanvas } from "../utils/canvasUtils.js";

import { getSelectionUiColor } from "../utils/colorUtils.js";

const SELECTION_BORDER_WIDTH = 1;
const HANDLE_SIZE = 10;
const HANDLE_BORDER_WIDTH = 1;
const HANDLE_OFFSET = HANDLE_SIZE / 2;

export function createSelectionUiMask({
  selectionBoxElement,
  selectionRect,
  selectedElement,
  rootRect,
  pixelRatio
}) {
  if (!selectionBoxElement || selectionBoxElement.classList.contains("hidden")) {
    return null;
  }

  const computedStyle = window.getComputedStyle(selectionBoxElement);

  if (computedStyle.display === "none") {
    return null;
  }

  const nextSelectionRect = selectionRect || selectionBoxElement.getBoundingClientRect();
  const rootRelativeSelectionRect = getRootRelativeRect({
    rootRect,
    selectionRect: nextSelectionRect
  });

  if (!isValidRect(rootRelativeSelectionRect)) {
    return null;
  }

  const maskCanvas = createMaskCanvas({
    widthCss: rootRelativeSelectionRect.width + HANDLE_SIZE,
    heightCss: rootRelativeSelectionRect.height + HANDLE_SIZE,
    pixelRatio
  });

  if (!maskCanvas) {
    return null;
  }

  const maskContext = maskCanvas.getContext("2d");

  if (!maskContext) {
    return null;
  }

  drawSelectionUiIntoMask({
    maskContext,
    selectionRect: rootRelativeSelectionRect,
    pixelRatio
  });

  return {
    imageData: maskContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height),
    leftPx: Math.round((rootRelativeSelectionRect.left - HANDLE_OFFSET) * pixelRatio),
    topPx: Math.round((rootRelativeSelectionRect.top - HANDLE_OFFSET) * pixelRatio),
    color: getSelectionUiColor({
      selectionBoxElement,
      selectedElement
    })
  };
}

function drawSelectionUiIntoMask({
  maskContext,
  selectionRect,
  pixelRatio
}) {
  maskContext.save();

  maskContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  maskContext.fillStyle = "black";

  drawSelectionRectangle({
    context: maskContext,
    width: selectionRect.width,
    height: selectionRect.height
  });

  drawCornerHandles({
    context: maskContext,
    width: selectionRect.width,
    height: selectionRect.height
  });

  maskContext.restore();
}

function drawSelectionRectangle({
  context,
  width,
  height
}) {
  drawRectOutline({
    context,
    left: HANDLE_OFFSET,
    top: HANDLE_OFFSET,
    width,
    height,
    borderWidth: SELECTION_BORDER_WIDTH
  });
}

function drawCornerHandles({
  context,
  width,
  height
}) {
  drawRectOutline({
    context,
    left: 0,
    top: 0,
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderWidth: HANDLE_BORDER_WIDTH
  });

  drawRectOutline({
    context,
    left: width,
    top: 0,
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderWidth: HANDLE_BORDER_WIDTH
  });

  drawRectOutline({
    context,
    left: 0,
    top: height,
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderWidth: HANDLE_BORDER_WIDTH
  });

  drawRectOutline({
    context,
    left: width,
    top: height,
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderWidth: HANDLE_BORDER_WIDTH
  });
}

function drawRectOutline({
  context,
  left,
  top,
  width,
  height,
  borderWidth
}) {
  if (width <= 0 || height <= 0) {
    return;
  }

  const safeBorderWidth = Math.min(borderWidth, width, height);

  context.fillRect(left, top, width, safeBorderWidth);
  context.fillRect(left, top + height - safeBorderWidth, width, safeBorderWidth);
  context.fillRect(left, top, safeBorderWidth, height);
  context.fillRect(left + width - safeBorderWidth, top, safeBorderWidth, height);
}

function getRootRelativeRect({
  rootRect,
  selectionRect
}) {
  return {
    left: selectionRect.left - rootRect.left,
    top: selectionRect.top - rootRect.top,
    width: selectionRect.width,
    height: selectionRect.height
  };
}
