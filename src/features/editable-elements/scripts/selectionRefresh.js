import {
  isEditableInteractionAllowed
} from "./editableInteraction.js";

export function initSelectionRefresh({
  selectionElement,
  selectionBox,
  editableSpatial
}) {
  let scheduledFrame = null;
  const cleanupFunctions = [];
  let observer = null;
  const selectionBoxElement = selectionBox?.getElement?.() || null;

  setupWindowResizeRefresh();
  setupWindowScrollRefresh();
  setupWindowLoadRefresh();
  setupFontRefresh();
  setupDomRefresh();

  refreshSelectionBox();

  function setupWindowResizeRefresh() {
    const handleResize = () => {
      scheduleRefresh();
    };

    window.addEventListener("resize", handleResize);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("resize", handleResize);
    });
  }

  function setupWindowScrollRefresh() {
    const handleScroll = () => {
      scheduleRefresh();
    };

    window.addEventListener("scroll", handleScroll, true);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("scroll", handleScroll, true);
    });
  }

  function setupWindowLoadRefresh() {
    const handleLoad = () => {
      scheduleRefresh();
    };

    window.addEventListener("load", handleLoad);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("load", handleLoad);
    });
  }

  function setupFontRefresh() {
    if (!document.fonts) {
      return;
    }

    document.fonts.ready.then(() => {
      scheduleRefresh();
    });
  }

  function setupDomRefresh() {
    if (typeof MutationObserver !== "function") {
      return;
    }

    observer = new MutationObserver((records) => {
      if (!shouldRefreshForSelectionMutation(records, selectionBoxElement)) {
        return;
      }

      scheduleRefresh();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });

    cleanupFunctions.push(() => {
      observer?.disconnect();
      observer = null;
    });
  }

  function scheduleRefresh() {
    if (scheduledFrame) {
      return;
    }

    scheduledFrame = window.requestAnimationFrame(() => {
      scheduledFrame = null;
      refreshSelectionBox();
    });
  }

  function refreshSelectionBox() {
    const selectedElement = selectionElement.getSelectedElement();

    if (!selectedElement) {
      return;
    }

    if (!selectedElement.isConnected) {
      selectionElement.deselectElement();
      return;
    }

    if (!isEditableInteractionAllowed(selectedElement)) {
      selectionElement.deselectElement();
      return;
    }

    selectionBox.update(selectedElement);

    const elementRect = editableSpatial?.getSelectionRect?.(selectedElement) ||
      editableSpatial?.getElementRect?.(selectedElement, {
        refresh: true
      }) ||
      null;

    if (elementRect) {
      selectionBox.update(selectedElement, elementRect);
    }

    editableSpatial?.scheduleSelectionUpdate(selectedElement);
  }

  return {
    refresh() {
      refreshSelectionBox();
    },

    destroy() {
      if (scheduledFrame) {
        window.cancelAnimationFrame?.(scheduledFrame);
        scheduledFrame = null;
      }

      cleanupFunctions.forEach((cleanup) => {
        cleanup();
      });
    }
  };
}

function shouldRefreshForSelectionMutation(records, selectionBoxElement) {
  if (!records.length || !selectionBoxElement) {
    return true;
  }

  return records.some((record) => {
    const target = record?.target;

    if (!isElementLike(target)) {
      return true;
    }

    return (
      target !== selectionBoxElement &&
      !selectionBoxElement.contains?.(target)
    );
  });
}

function isElementLike(value) {
  return Boolean(value && typeof value === "object");
}
