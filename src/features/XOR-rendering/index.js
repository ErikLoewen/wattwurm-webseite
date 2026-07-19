import "./XOR-rendering.css";

import { initXorCanvas } from "./scripts/xorCanvas.js";
import { getXorTextElements } from "./scripts/xorTextElements.js";
import { renderXorText } from "./scripts/xorTextRenderer.js";
import { initXorRenderingRefresh } from "./scripts/xorRenderingRefresh.js";
import { initXorSpatial } from "./scripts/xorSpatial.js";

export function initXorRendering({
  root,
  editableElements,
  selectionBox,
  selectionElement,
  spatial
} = {}) {
  if (!root) {
    console.warn("XOR rendering root was not found.");

    return {
      render() {},
      scheduleRender() {},
      setEditableElements() {},
      destroy() {},
      getCanvas() {
        return null;
      },
      getRefreshController() {
        return null;
      }
    };
  }

  let currentEditableElements = editableElements || [];
  let scheduledFrame = null;
  let destroyed = false;

  const xorCanvas = initXorCanvas({
    root
  });
  const unsubscribeSelection = selectionElement?.subscribe?.(() => {
    scheduleRender();
  }) || function unsubscribeSelection() {};
  const xorSpatial = initXorSpatial({
    spatial,
    root,
    scheduleRender
  });
  const selectionBoxElement = selectionBox?.getElement?.() || null;

  const xorRenderingRefresh = initXorRenderingRefresh({
    root,
    scheduleRootUpdate() {
      xorSpatial.scheduleRootUpdate();
    },
    scheduleRender
  });

  scheduleRender();

  function render() {
    if (destroyed) {
      return;
    }

    scheduledFrame = null;
    xorSpatial.flushGeometry();

    const rootRect = xorSpatial.getRootRect() || root.getBoundingClientRect();
    const xorTextItems = getXorTextItems();
    const selectionUi = xorSpatial.getSelectionUi({
      selectionBox
    });

    xorCanvas.resize(rootRect);

    const didRender = renderXorText({
      canvas: xorCanvas.getElement(),
      rootRect,
      textItems: xorTextItems,
      selectionUi,
      selectedElement: selectionElement?.getSelectedElement?.() || null
    });

    syncXorVisibility(didRender);
  }

  function scheduleRender() {
    if (destroyed || scheduledFrame) {
      return;
    }

    scheduledFrame = window.requestAnimationFrame(() => {
      render();
    });
  }

  function setEditableElements(nextEditableElements) {
    currentEditableElements = nextEditableElements || [];
    scheduleRender();
  }

  function destroy() {
    destroyed = true;

    if (scheduledFrame) {
      window.cancelAnimationFrame(scheduledFrame);
      scheduledFrame = null;
    }

    unsubscribeSelection();
    xorSpatial.destroy();
    xorRenderingRefresh.destroy();
    xorCanvas.destroy();
    syncXorVisibility(false);
  }

  return {
    render,
    scheduleRender,
    setEditableElements,
    destroy,

    getCanvas() {
      return xorCanvas.getElement();
    },

    getRefreshController() {
      return xorRenderingRefresh;
    }
  };

  function getXorTextItems() {
    const items = xorSpatial.getTextItems({
      editableElements: currentEditableElements
    });

    if (items.length) {
      return items;
    }

    return getXorTextElements({
      editableElements: currentEditableElements
    }).map((element) => {
      return {
        id: null,
        element,
        rect: null
      };
    });
  }

  function syncXorVisibility(isActive) {
    if (isActive) {
      root.dataset.xorRenderingActive = "true";

      if (selectionBoxElement) {
        selectionBoxElement.dataset.xorSelectionUi = "true";
      }

      return;
    }

    delete root.dataset.xorRenderingActive;

    if (selectionBoxElement) {
      delete selectionBoxElement.dataset.xorSelectionUi;
    }
  }
}
