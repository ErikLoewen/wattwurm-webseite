import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initEditableSpatial } from "./editableSpatial.js";
import { initSelectionRefresh } from "./selectionRefresh.js";

test("selection refresh can use cached rect", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const selectedElement = makeEditableElement("text");
  const selectionElement = makeSelectionElement(selectedElement);
  const selectionBox = makeSelectionBox();
  const spatial = initSpatial(makeFrameQueue());
  const editableSpatial = initEditableSpatial({
    spatial,
    editableElements: [selectedElement],
    selectionBox,
    selectionElement
  });

  globalThis.window = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    requestAnimationFrame(callback) {
      callback();
      return 1;
    }
  };
  globalThis.document = {
    fonts: null,
    body: {}
  };

  try {
    initSelectionRefresh({
      selectionElement,
      selectionBox,
      editableSpatial
    });

    assert.deepEqual(selectionBox.lastRect, {
      x: 20,
      y: 30,
      left: 20,
      top: 30,
      width: 80,
      height: 24,
      right: 100,
      bottom: 54
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection refresh updates selection box before cached rect refresh", () => {
  const savedGlobals = saveGlobals();
  const selectedElement = makeEditableElement("text");
  const selectionBox = makeSelectionBox();

  globalThis.window = {
    addEventListener() {},
    requestAnimationFrame(callback) {
      callback();
      return 1;
    }
  };
  globalThis.document = {
    fonts: null,
    body: {}
  };

  try {
    initSelectionRefresh({
      selectionElement: makeSelectionElement(selectedElement),
      selectionBox,
      editableSpatial: {
        getElementRect() {
          assert.equal(selectionBox.updateCalls.length, 1);

          return {
            x: 20,
            y: 30,
            left: 20,
            top: 30,
            width: 80,
            height: 24,
            right: 100,
            bottom: 54
          };
        },
        scheduleSelectionUpdate() {}
      }
    });

    assert.equal(selectionBox.updateCalls.length, 2);
    assert.equal(selectionBox.updateCalls[0].rect, undefined);
    assert.deepEqual(selectionBox.updateCalls[1].rect, {
      x: 20,
      y: 30,
      left: 20,
      top: 30,
      width: 80,
      height: 24,
      right: 100,
      bottom: 54
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection refresh ignores selection ui mutations", () => {
  const savedGlobals = saveGlobals();
  const mutationCallbacks = [];
  const frameQueue = [];
  const selectedElement = makeEditableElement("text");
  const selectionBox = makeSelectionBox();

  globalThis.window = {
    addEventListener() {},
    requestAnimationFrame(callback) {
      frameQueue.push(callback);
      return frameQueue.length;
    }
  };
  globalThis.document = {
    fonts: null,
    body: {}
  };
  globalThis.MutationObserver = class MutationObserver {
    constructor(callback) {
      mutationCallbacks.push(callback);
    }

    observe() {}
    disconnect() {}
  };

  try {
    initSelectionRefresh({
      selectionElement: makeSelectionElement(selectedElement),
      selectionBox,
      editableSpatial: {
        getElementRect() {
          return null;
        },
        scheduleSelectionUpdate() {}
      }
    });

    mutationCallbacks[0]([{
      target: selectionBox.getElement()
    }]);

    assert.equal(frameQueue.length, 0);

    mutationCallbacks[0]([{
      target: {}
    }]);

    assert.equal(frameQueue.length, 1);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("scroll refresh does not mutate editable element style", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  const selectedElement = makeEditableElement("text");

  globalThis.window = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    requestAnimationFrame(callback) {
      callback();
      return 1;
    }
  };
  globalThis.document = {
    fonts: null,
    body: {}
  };

  try {
    initSelectionRefresh({
      selectionElement: makeSelectionElement(selectedElement),
      selectionBox: makeSelectionBox(),
      editableSpatial: {
        getElementRect() {
          return null;
        },
        scheduleSelectionUpdate() {}
      }
    });

    listeners.get("scroll")();

    assert.deepEqual(selectedElement.style, {
      left: "",
      top: "",
      position: ""
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function makeFrameQueue() {
  return {
    requestAnimationFrame(callback) {
      callback(0);
      return 1;
    },
    cancelAnimationFrame() {}
  };
}

function makeEditableElement(kind) {
  return {
    dataset: {
      editableKind: kind
    },
    isConnected: true,
    style: {
      left: "",
      top: "",
      position: ""
    },
    getBoundingClientRect() {
      return {
        left: 20,
        top: 30,
        width: 80,
        height: 24,
        right: 100,
        bottom: 54
      };
    }
  };
}

function makeSelectionElement(selectedElement) {
  return {
    getSelectedElement() {
      return selectedElement;
    },
    deselectElement() {},
    subscribe() {
      return function unsubscribe() {};
    }
  };
}

function makeSelectionBox() {
  const selectionBoxElement = {
    dataset: {},
    contains(target) {
      return target === this;
    },
    querySelectorAll() {
      return [];
    }
  };

  return {
    lastRect: null,
    updateCalls: [],
    update(element, elementRect) {
      this.updateCalls.push({
        element,
        rect: elementRect
      });
      this.lastRect = elementRect;
    },
    getElement() {
      return selectionBoxElement;
    }
  };
}

function saveGlobals() {
  return {
    document: globalThis.document,
    window: globalThis.window,
    MutationObserver: globalThis.MutationObserver
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("window", savedGlobals.window);
  restoreGlobal("MutationObserver", savedGlobals.MutationObserver);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
