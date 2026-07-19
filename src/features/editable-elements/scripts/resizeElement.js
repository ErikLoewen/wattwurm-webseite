import {
  isEditableInteractionAllowed
} from "./editableInteraction.js";

export function initResizeElement({
  selectionElement,
  selectionBox,
  editableSpatial
}) {
  let resizeState = null;
  const cleanupFunctions = [];
  const unsubscribeSelection = selectionElement?.subscribe?.((event) => {
    if (!resizeState) {
      return;
    }

    if (event?.selectedElement !== resizeState.element) {
      stopResize({
        releasePointerCapture: true
      });
    }
  }) || function unsubscribeSelection() {};

  const selectionBoxElement = selectionBox.getElement();
  const resizeHandles = Array.from(
    selectionBoxElement.querySelectorAll(".resize-handle")
  );

  setupResizeStartEvents();
  setupResizeMoveEvent();
  setupResizeEndEvent();
  setupResizeCancelEvent();

  function setupResizeStartEvents() {
    resizeHandles.forEach((handle) => {
      const handlePointerDown = (event) => {
        const selectedElement = selectionElement.getSelectedElement();

        if (!selectedElement) {
          return;
        }

        if (!isEditableInteractionAllowed(selectedElement)) {
          return;
        }

        startResize(selectedElement, handle, event);
      };
      const handleLostPointerCapture = () => {
        stopResize();
      };

      handle.addEventListener("pointerdown", handlePointerDown);
      handle.addEventListener("lostpointercapture", handleLostPointerCapture);
      cleanupFunctions.push(() => {
        handle.removeEventListener?.("pointerdown", handlePointerDown);
        handle.removeEventListener?.(
          "lostpointercapture",
          handleLostPointerCapture
        );
      });
    });
  }

  function setupResizeMoveEvent() {
    const handlePointerMove = (event) => {
      resizeElement(event);
    };

    window.addEventListener("pointermove", handlePointerMove);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("pointermove", handlePointerMove);
    });
  }

  function setupResizeEndEvent() {
    const handlePointerUp = () => {
      stopResize();
    };

    window.addEventListener("pointerup", handlePointerUp);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("pointerup", handlePointerUp);
    });
  }

  function setupResizeCancelEvent() {
    const handlePointerCancel = () => {
      stopResize();
    };

    window.addEventListener("pointercancel", handlePointerCancel);
    cleanupFunctions.push(() => {
      window.removeEventListener?.("pointercancel", handlePointerCancel);
    });
  }

  function startResize(element, handle, event) {
    if (!isEditableInteractionAllowed(element)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const handleName = handle.dataset.handle;

    if (!handleName) {
      return;
    }

    const startScaleX = getCurrentScale(element, "--editable-scale-x");
    const startScaleY = getCurrentScale(element, "--editable-scale-y");

    const startBox = {
      left: element.offsetLeft,
      top: element.offsetTop,
      width: element.offsetWidth * startScaleX,
      height: element.offsetHeight * startScaleY
    };

    const fixedPoint = getFixedPoint(handleName, startBox);

    resizeState = {
      element: element,
      handleName: handleName,
      fixedX: fixedPoint.x,
      fixedY: fixedPoint.y,
      baseWidth: element.offsetWidth,
      baseHeight: element.offsetHeight,
      pointerId: event.pointerId,
      captureElement: handle
    };

    handle.setPointerCapture(event.pointerId);
  }

  function resizeElement(event) {
    if (!resizeState) {
      return;
    }

    if (!isEditableInteractionAllowed(resizeState.element)) {
      cancelResize();
      return;
    }

    const parent = resizeState.element.offsetParent;

    if (!parent) {
      return;
    }

    const parentRect = parent.getBoundingClientRect();

    const pointerX = event.clientX - parentRect.left;
    const pointerY = event.clientY - parentRect.top;

    const nextBox = getNextBox({
      handleName: resizeState.handleName,
      fixedX: resizeState.fixedX,
      fixedY: resizeState.fixedY,
      pointerX: pointerX,
      pointerY: pointerY
    });

    const constrainedBox = applyMinimumSize({
      box: nextBox,
      handleName: resizeState.handleName,
      fixedX: resizeState.fixedX,
      fixedY: resizeState.fixedY,
      minWidth: 20,
      minHeight: 20
    });

    const nextScaleX = constrainedBox.width / resizeState.baseWidth;
    const nextScaleY = constrainedBox.height / resizeState.baseHeight;

    resizeState.element.style.left = `${constrainedBox.left}px`;
    resizeState.element.style.top = `${constrainedBox.top}px`;
    resizeState.element.style.right = "auto";
    resizeState.element.style.bottom = "auto";

    resizeState.element.style.setProperty("--editable-scale-x", nextScaleX);
    resizeState.element.style.setProperty("--editable-scale-y", nextScaleY);

    updateSelectionBox(resizeState.element);
    editableSpatial?.scheduleElementUpdate(resizeState.element);
  }

  function updateSelectionBox(element) {
    selectionBox.update(element);

    const selectionRect = editableSpatial?.getSelectionRect?.(element) || null;

    if (!selectionRect) {
      return;
    }

    selectionBox.update(element, selectionRect);
  }

  function stopResize({
    releasePointerCapture = false
  } = {}) {
    if (releasePointerCapture) {
      releaseResizePointerCapture();
    }

    resizeState = null;
  }

  function cancelResize({
    element = null
  } = {}) {
    if (!resizeState) {
      return false;
    }

    if (element && resizeState.element !== element) {
      return false;
    }

    stopResize({
      releasePointerCapture: true
    });
    return true;
  }

  function releaseResizePointerCapture() {
    const captureElement = resizeState?.captureElement;
    const pointerId = resizeState?.pointerId;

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

  function getCurrentScale(element, propertyName) {
    const scaleValue = element.style.getPropertyValue(propertyName);

    if (!scaleValue) {
      return 1;
    }

    const parsedScale = parseFloat(scaleValue);

    if (Number.isNaN(parsedScale)) {
      return 1;
    }

    return parsedScale;
  }

  function getFixedPoint(handleName, box) {
    if (handleName === "south-east") {
      return {
        x: box.left,
        y: box.top
      };
    }

    if (handleName === "north-west") {
      return {
        x: box.left + box.width,
        y: box.top + box.height
      };
    }

    if (handleName === "north-east") {
      return {
        x: box.left,
        y: box.top + box.height
      };
    }

    if (handleName === "south-west") {
      return {
        x: box.left + box.width,
        y: box.top
      };
    }

    return {
      x: box.left,
      y: box.top
    };
  }

  function getNextBox({
    handleName,
    fixedX,
    fixedY,
    pointerX,
    pointerY
  }) {
    if (handleName === "south-east") {
      return {
        left: fixedX,
        top: fixedY,
        width: pointerX - fixedX,
        height: pointerY - fixedY
      };
    }

    if (handleName === "north-west") {
      return {
        left: pointerX,
        top: pointerY,
        width: fixedX - pointerX,
        height: fixedY - pointerY
      };
    }

    if (handleName === "north-east") {
      return {
        left: fixedX,
        top: pointerY,
        width: pointerX - fixedX,
        height: fixedY - pointerY
      };
    }

    if (handleName === "south-west") {
      return {
        left: pointerX,
        top: fixedY,
        width: fixedX - pointerX,
        height: pointerY - fixedY
      };
    }

    return {
      left: fixedX,
      top: fixedY,
      width: 0,
      height: 0
    };
  }

  function applyMinimumSize({
    box,
    handleName,
    fixedX,
    fixedY,
    minWidth,
    minHeight
  }) {
    const constrainedBox = {
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height
    };

    if (constrainedBox.width < minWidth) {
      constrainedBox.width = minWidth;

      if (
        handleName === "north-west" ||
        handleName === "south-west"
      ) {
        constrainedBox.left = fixedX - minWidth;
      }
    }

    if (constrainedBox.height < minHeight) {
      constrainedBox.height = minHeight;

      if (
        handleName === "north-west" ||
        handleName === "north-east"
      ) {
        constrainedBox.top = fixedY - minHeight;
      }
    }

    return constrainedBox;
  }

  return {
    cancelResize,

    destroy() {
      cancelResize();
      unsubscribeSelection();
      cleanupFunctions.forEach((cleanup) => {
        cleanup();
      });
    }
  };
}
