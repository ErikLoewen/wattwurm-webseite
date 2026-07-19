import {
  isEditableInteractionAllowed
} from "./editableInteraction.js";
import {
  findEditableInteractionCandidateFromPoint
} from "./editableInteractionPicking.js";

export function initDragElement({
  editableElements,
  getEditableElements,
  editableSelector,
  selectionElement,
  selectionBox,
  editableSpatial,
  documentNode = globalThis.document
}) {
  let dragState = null;
  const cleanupFunctions = [];
  const unsubscribeSelection = selectionElement?.subscribe?.((event) => {
    if (!dragState) {
      return;
    }

    if (event?.selectedElement !== dragState.element) {
      stopDrag({
        releasePointerCapture: true
      });
    }
  }) || function unsubscribeSelection() {};

  setupDragStartEvents();
  setupDragMoveEvent();
  setupDragEndEvent();
  setupDragCancelEvent();
  setupLostPointerCaptureEvent();
  setupScrollDuringDragEvent();

  function setupDragStartEvents() {
    const handlePointerDown = (event) => {
      if (event?.target && selectionBox?.contains?.(event.target)) {
        return;
      }

      const element = findEditableInteractionCandidateFromPoint({
        documentNode,
        event,
        editableElements,
        getEditableElements,
        editableSelector
      });

      if (!element) {
        return;
      }

      startDrag(element, event);
    };

    documentNode?.addEventListener?.("pointerdown", handlePointerDown);
    cleanupFunctions.push(() => {
      documentNode?.removeEventListener?.("pointerdown", handlePointerDown);
    });
  }

  function setupDragMoveEvent() {
    const handlePointerMove = (event) => {
      moveDrag(event);
    };

    window.addEventListener("pointermove", handlePointerMove);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("pointermove", handlePointerMove);
    });
  }

  function setupDragEndEvent() {
    const handlePointerUp = () => {
      stopDrag();
    };

    window.addEventListener("pointerup", handlePointerUp);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("pointerup", handlePointerUp);
    });
  }

  function setupDragCancelEvent() {
    const handlePointerCancel = () => {
      stopDrag();
    };

    window.addEventListener("pointercancel", handlePointerCancel);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("pointercancel", handlePointerCancel);
    });
  }

  function setupLostPointerCaptureEvent() {
    const handleLostPointerCapture = (event) => {
      if (!dragState) {
        return;
      }

      if (event?.pointerId != null && event.pointerId !== dragState.pointerId) {
        return;
      }

      stopDrag();
    };

    window.addEventListener("lostpointercapture", handleLostPointerCapture);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("lostpointercapture", handleLostPointerCapture);
    });
  }

  function setupScrollDuringDragEvent() {
    const handleScroll = () => {
      updateDragPositionFromLastPointer();
    };

    window.addEventListener("scroll", handleScroll, true);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("scroll", handleScroll, true);
    });
  }

  function startDrag(element, event) {
    if (event.button !== 0) {
      return;
    }

    if (!isEditableInteractionAllowed(element)) {
      return;
    }

    event.preventDefault?.();

    selectionElement.selectElement(element);

    const parent = element.offsetParent;

    if (!parent) {
      return;
    }

    const elementRect = element.getBoundingClientRect();

    dragState = {
      element,
      parent,
      pointerOffsetX: event.clientX - elementRect.left,
      pointerOffsetY: event.clientY - elementRect.top,
      lastClientX: event.clientX,
      lastClientY: event.clientY,
      pointerId: event.pointerId,
      captureElement: element,
      hasMoved: false
    };

    element.setPointerCapture?.(event.pointerId);
  }

  function moveDrag(event) {
    if (!dragState) {
      return;
    }

    if (!isEditableInteractionAllowed(dragState.element)) {
      cancelDrag();
      return;
    }

    dragState.lastClientX = event.clientX;
    dragState.lastClientY = event.clientY;
    dragState.hasMoved = true;

    updateElementPositionFromPointer({
      clientX: event.clientX,
      clientY: event.clientY
    });
  }

  function updateDragPositionFromLastPointer() {
    if (!dragState) {
      return;
    }

    if (!isEditableInteractionAllowed(dragState.element)) {
      cancelDrag();
      return;
    }

    updateElementPositionFromPointer({
      clientX: dragState.lastClientX,
      clientY: dragState.lastClientY
    });
  }

  function updateElementPositionFromPointer({
    clientX,
    clientY
  }) {
    if (!dragState) {
      return;
    }

    const parentRect = dragState.parent.getBoundingClientRect();

    const nextLeft = clientX - parentRect.left - dragState.pointerOffsetX;
    const nextTop = clientY - parentRect.top - dragState.pointerOffsetY;

    dragState.element.style.position = "absolute";
    dragState.element.style.left = `${nextLeft}px`;
    dragState.element.style.top = `${nextTop}px`;
    dragState.element.style.right = "auto";
    dragState.element.style.bottom = "auto";

    selectionBox.update(dragState.element);
    editableSpatial?.scheduleElementUpdate(dragState.element);
  }

  function stopDrag({
    releasePointerCapture = false
  } = {}) {
    if (releasePointerCapture) {
      releaseDragPointerCapture();
    }

    dragState = null;
  }

  function cancelDrag({
    element = null
  } = {}) {
    if (!dragState) {
      return false;
    }

    if (element && dragState.element !== element) {
      return false;
    }

    stopDrag({
      releasePointerCapture: true
    });
    return true;
  }

  function releaseDragPointerCapture() {
    const captureElement = dragState?.captureElement;
    const pointerId = dragState?.pointerId;

    if (
      pointerId == null ||
      typeof captureElement?.releasePointerCapture !== "function"
    ) {
      return;
    }

    try {
      if (
        typeof captureElement.hasPointerCapture === "function" &&
        !captureElement.hasPointerCapture(pointerId)
      ) {
        return;
      }

      captureElement.releasePointerCapture(pointerId);
    } catch {
      // Pointer capture may already be gone.
    }
  }

  return {
    cancelDrag,

    destroy() {
      cancelDrag();
      unsubscribeSelection();
      cleanupFunctions.forEach((cleanup) => {
        cleanup();
      });
    }
  };
}
