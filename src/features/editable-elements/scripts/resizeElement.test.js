import assert from "node:assert/strict";
import test from "node:test";

import { initResizeElement } from "./resizeElement.js";

test("selection switch clears stale resize state", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const firstElement = makeResizableElement();
  const secondElement = makeResizableElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(firstElement);

  globalThis.window = makeWindow(listeners);

  try {
    initResizeElement({
      selectionElement,
      selectionBox,
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    selectionBox.handles[0].listeners.pointerdown(makePointerEvent());
    listeners.get("pointermove")({
      clientX: 60,
      clientY: 80
    });

    const leftAfterResize = firstElement.style.left;
    const topAfterResize = firstElement.style.top;

    selectionElement.emitSelection(secondElement);
    listeners.get("pointermove")({
      clientX: 90,
      clientY: 110
    });

    assert.equal(firstElement.style.left, leftAfterResize);
    assert.equal(firstElement.style.top, topAfterResize);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("lost pointer capture clears active resize state", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makeResizableElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(element);

  globalThis.window = makeWindow(listeners);

  try {
    initResizeElement({
      selectionElement,
      selectionBox,
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    selectionBox.handles[0].listeners.pointerdown(makePointerEvent());
    selectionBox.handles[0].listeners.lostpointercapture();
    listeners.get("pointermove")({
      clientX: 70,
      clientY: 90
    });

    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("locked element cannot be resized", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makeResizableElement({
    editableInteraction: "locked"
  });
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(element);

  globalThis.window = makeWindow(listeners);

  try {
    initResizeElement({
      selectionElement,
      selectionBox,
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    selectionBox.handles[0].listeners.pointerdown(makePointerEvent());
    listeners.get("pointermove")({
      clientX: 60,
      clientY: 80
    });

    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
    assert.equal(selectionBox.handles[0].captureCalls, 0);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("runtime lock cancels resize and releases pointer capture", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makeResizableElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(element);

  globalThis.window = makeWindow(listeners);

  try {
    initResizeElement({
      selectionElement,
      selectionBox,
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    selectionBox.handles[0].listeners.pointerdown(makePointerEvent());
    element.dataset.editableInteraction = "locked";
    listeners.get("pointermove")({
      clientX: 70,
      clientY: 90
    });

    assert.equal(selectionBox.handles[0].releaseCalls, 1);
    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("resize updates selection box with the fresh selection rect", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makeResizableElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(element);
  const selectionRect = {
    left: 14,
    top: 18,
    width: 120,
    height: 36
  };

  globalThis.window = makeWindow(listeners);

  try {
    initResizeElement({
      selectionElement,
      selectionBox,
      editableSpatial: {
        getSelectionRect() {
          return selectionRect;
        },
        scheduleElementUpdate() {}
      }
    });

    selectionBox.handles[0].listeners.pointerdown(makePointerEvent());
    listeners.get("pointermove")({
      clientX: 60,
      clientY: 80
    });

    assert.equal(selectionBox.updateCalls.length, 2);
    assert.equal(selectionBox.updateCalls[0].rect, undefined);
    assert.equal(selectionBox.updateCalls[1].rect, selectionRect);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function makeWindow(listeners) {
  return {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type) {
      listeners.delete(type);
    }
  };
}

function makeSelectionElement(initialSelectedElement) {
  let selectedElement = initialSelectedElement;
  let listener = function listener() {};

  return {
    getSelectedElement() {
      return selectedElement;
    },
    subscribe(nextListener) {
      listener = nextListener;

      return function unsubscribe() {
        listener = function listener() {};
      };
    },
    emitSelection(nextSelectedElement) {
      selectedElement = nextSelectedElement;
      listener({
        selectedElement
      });
    }
  };
}

function makeSelectionBox() {
  const handles = [
    makeHandle("south-east"),
    makeHandle("north-west"),
    makeHandle("north-east"),
    makeHandle("south-west")
  ];

  return {
    handles,
    updateCalls: [],
    update(element, rect) {
      this.updateCalls.push({
        element,
        rect
      });
    },
    getElement() {
      return {
        querySelectorAll() {
          return handles;
        }
      };
    }
  };
}

function makeHandle(handleName) {
  return {
    dataset: {
      handle: handleName
    },
    listeners: {},
    captureCalls: 0,
    releaseCalls: 0,
    addEventListener(type, listener) {
      this.listeners[type] = listener;
    },
    removeEventListener(type) {
      delete this.listeners[type];
    },
    setPointerCapture() {
      this.captureCalls += 1;
    },
    hasPointerCapture() {
      return true;
    },
    releasePointerCapture() {
      this.releaseCalls += 1;
    }
  };
}

function makeResizableElement(dataset = {}) {
  const styleValues = new Map();

  return {
    dataset,
    offsetLeft: 20,
    offsetTop: 30,
    offsetWidth: 80,
    offsetHeight: 40,
    offsetParent: {
      getBoundingClientRect() {
        return {
          left: 10,
          top: 20
        };
      }
    },
    style: {
      left: "",
      top: "",
      right: "",
      bottom: "",
      setProperty(name, value) {
        styleValues.set(name, value);
      },
      getPropertyValue(name) {
        return styleValues.get(name) || "";
      }
    }
  };
}

function makePointerEvent() {
  return {
    pointerId: 1,
    preventDefault() {},
    stopPropagation() {}
  };
}

function saveGlobals() {
  return {
    window: globalThis.window
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("window", savedGlobals.window);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
