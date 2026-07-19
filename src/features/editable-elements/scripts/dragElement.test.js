import assert from "node:assert/strict";
import test from "node:test";

import { initDragElement } from "./dragElement.js";

test("pointerup clears active drag state", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makePointerElement();
  const document = makeDocument([element]);

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: makeSelectionElement(),
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    document.listeners.get("pointerdown")(makePointerEvent(element));
    listeners.get("pointerup")();
    listeners.get("scroll")();

    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("pointercancel clears active drag state", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makePointerElement();
  const document = makeDocument([element]);

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: makeSelectionElement(),
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    document.listeners.get("pointerdown")(makePointerEvent(element));
    listeners.get("pointercancel")();
    listeners.get("pointermove")({
      clientX: 60,
      clientY: 80
    });

    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("lost pointer capture clears active drag state", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makePointerElement();
  const document = makeDocument([element]);

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: makeSelectionElement(),
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    document.listeners.get("pointerdown")(makePointerEvent(element));
    listeners.get("lostpointercapture")({
      pointerId: 1
    });
    listeners.get("scroll")();

    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection switch clears stale drag state", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const firstElement = makePointerElement();
  const secondElement = makePointerElement();
  const document = makeDocument([firstElement]);
  const selectionElement = makeSelectionElement();

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [firstElement, secondElement],
      editableSelector: ".editable-element",
      selectionElement,
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    document.listeners.get("pointerdown")(makePointerEvent(firstElement));
    listeners.get("pointermove")({
      clientX: 40,
      clientY: 50
    });

    const leftAfterDrag = firstElement.style.left;
    const topAfterDrag = firstElement.style.top;

    selectionElement.emitSelection(secondElement);
    listeners.get("pointermove")({
      clientX: 80,
      clientY: 100
    });

    assert.equal(firstElement.style.left, leftAfterDrag);
    assert.equal(firstElement.style.top, topAfterDrag);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("locked element cannot be dragged", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makePointerElement({
    editableInteraction: "locked"
  });
  const document = makeDocument([element]);

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: makeSelectionElement(),
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    document.listeners.get("pointerdown")(makePointerEvent(element));
    listeners.get("pointermove")({
      clientX: 60,
      clientY: 80
    });

    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
    assert.equal(element.captureCalls, 0);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("runtime lock cancels drag and releases pointer capture", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makePointerElement();
  const document = makeDocument([element]);

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: makeSelectionElement(),
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    document.listeners.get("pointerdown")(makePointerEvent(element));
    element.dataset.editableInteraction = "locked";
    listeners.get("pointermove")({
      clientX: 60,
      clientY: 80
    });

    assert.equal(element.releaseCalls, 1);
    assert.equal(element.style.left, "");
    assert.equal(element.style.top, "");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("runtime unlock does not duplicate drag listeners", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const element = makePointerElement({
    editableInteraction: "locked"
  });
  const document = makeDocument([element]);

  globalThis.window = makeWindow(listeners);
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: makeSelectionElement(),
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate() {}
      }
    });

    delete element.dataset.editableInteraction;

    assert.equal(document.listenerCounts.get("pointerdown"), 1);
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

function makeDocument(pointElements) {
  const listeners = new Map();
  const listenerCounts = new Map();

  return {
    listeners,
    listenerCounts,
    elementsFromPoint() {
      return pointElements;
    },
    addEventListener(type, listener) {
      listeners.set(type, listener);
      listenerCounts.set(type, (listenerCounts.get(type) || 0) + 1);
    },
    removeEventListener(type) {
      listeners.delete(type);
    }
  };
}

function makeSelectionElement() {
  let listener = function listener() {};

  return {
    selectElement() {},
    subscribe(nextListener) {
      listener = nextListener;

      return function unsubscribe() {
        listener = function listener() {};
      };
    },
    emitSelection(selectedElement) {
      listener({
        selectedElement
      });
    }
  };
}

function makePointerElement(dataset = {}) {
  const parent = {
    getBoundingClientRect() {
      return {
        left: 10,
        top: 20
      };
    }
  };

  return {
    dataset: {
      editableKind: "text",
      ...dataset
    },
    listeners: {},
    captureCalls: 0,
    releaseCalls: 0,
    style: {
      position: "",
      left: "",
      top: "",
      right: "",
      bottom: ""
    },
    offsetParent: parent,
    addEventListener(type, listener) {
      this.listeners[type] = listener;
    },
    removeEventListener(type) {
      delete this.listeners[type];
    },
    classList: {
      contains(name) {
        return name === "editable-element";
      }
    },
    setPointerCapture() {
      this.captureCalls += 1;
    },
    hasPointerCapture() {
      return true;
    },
    releasePointerCapture() {
      this.releaseCalls += 1;
    },
    getBoundingClientRect() {
      return {
        left: 20,
        top: 30
      };
    }
  };
}

function makePointerEvent(target) {
  return {
    button: 0,
    target,
    clientX: 25,
    clientY: 35,
    pointerId: 1,
    preventDefault() {}
  };
}

function saveGlobals() {
  return {
    window: globalThis.window,
    document: globalThis.document
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("window", savedGlobals.window);
  restoreGlobal("document", savedGlobals.document);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
