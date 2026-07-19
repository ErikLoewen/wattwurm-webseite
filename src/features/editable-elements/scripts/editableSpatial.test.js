import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initDragElement } from "./dragElement.js";
import { EDITABLE_TEXT_RECT_INSETS } from "./getEditableElementRect.js";
import { initEditableSpatial } from "./editableSpatial.js";

test("editable items register with correct roles", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const selectionElement = makeSelectionElement();

  initEditableSpatial({
    spatial,
    editableElements: [
      makeEditableElement("text"),
      makeEditableElement("image")
    ],
    selectionBox: makeSelectionBox(),
    selectionElement
  });

  assert.deepEqual(spatial.listItemIds({
    role: "editable-element"
  }), [
    "editable:1",
    "editable:2"
  ]);
  assert.deepEqual(spatial.getSnapshot("editable:1").roles, ["editable-element"]);
  assert.deepEqual(spatial.getSnapshot("editable:2").roles, [
    "editable-element"
  ]);
  assert.deepEqual(spatial.listItemIds({
    role: "xor-text"
  }), ["editable-render:1"]);
});

test("locked editable item remains spatially registered", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const lockedElement = makeEditableElement("text");

  lockedElement.dataset.editableInteraction = "locked";

  initEditableSpatial({
    spatial,
    editableElements: [lockedElement],
    selectionBox: makeSelectionBox(),
    selectionElement: makeSelectionElement()
  });

  assert.deepEqual(spatial.listItemIds({
    role: "editable-element"
  }), ["editable:1"]);
  assert.deepEqual(spatial.getSnapshot("editable:1").roles, ["editable-element"]);
  assert.deepEqual(spatial.listItemIds({
    role: "xor-text"
  }), ["editable-render:1"]);
});

test("selection box and handles register with shared roles", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const selectionBox = makeSelectionBox();

  initEditableSpatial({
    spatial,
    editableElements: [],
    selectionBox,
    selectionElement: makeSelectionElement()
  });

  assert.deepEqual(spatial.getSnapshot("selection-box").roles, [
    "selection-ui"
  ]);
  assert.deepEqual(spatial.listItemIds({
    role: "resize-handle"
  }), [
    "selection-handle:north-west",
    "selection-handle:north-east",
    "selection-handle:south-west",
    "selection-handle:south-east"
  ]);
});

test("deselect disables selection ui items", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const selectionBox = makeSelectionBox();
  const selectedElement = makeEditableElement("text");
  const selectionElement = makeSelectionElement();
  const editableSpatial = initEditableSpatial({
    spatial,
    editableElements: [selectedElement],
    selectionBox,
    selectionElement
  });

  selectionElement.emitSelection(selectedElement);

  assert.equal(spatial.getSnapshot("selection-box").enabled, true);

  selectionElement.emitSelection(null);

  assert.equal(spatial.getSnapshot("selection-box").enabled, false);
  assert.equal(
    spatial.getSnapshot("selection-handle:north-west").enabled,
    false
  );

  editableSpatial.destroy();
});

test("drag schedules spatial update through editableSpatial hook", () => {
  const listeners = new Map();
  const movedElements = [];
  const parent = {
    getBoundingClientRect() {
      return {
        left: 10,
        top: 20
      };
    }
  };
  const element = makePointerElement(parent);
  const document = makeDocument([element]);

  globalThis.window = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    }
  };
  globalThis.document = document;

  try {
    initDragElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionElement: {
        selectElement() {}
      },
      selectionBox: {
        update() {}
      },
      editableSpatial: {
        scheduleElementUpdate(nextElement) {
          movedElements.push(nextElement);
        }
      }
    });

    document.listeners.get("pointerdown")({
      button: 0,
      target: element,
      preventDefault() {},
      clientX: 25,
      clientY: 35,
      pointerId: 1
    });

    listeners.get("pointermove")({
      clientX: 40,
      clientY: 50
    });

    assert.deepEqual(movedElements, [element]);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});

test("editable spatial uses expanded text rect for text items", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const textElement = makeEditableElement("text", {
    rect: {
      left: 10,
      top: 20,
      width: 80,
      height: 24
    },
    rangeRect: {
      left: 10,
      top: 16,
      width: 92,
      height: 32
    },
    textAscent: 26
  });

  initEditableSpatial({
    spatial,
    editableElements: [textElement],
    selectionBox: makeSelectionBox(),
    selectionElement: makeSelectionElement()
  });

  spatial.flush();

  assert.deepEqual(
    spatial.getRect("editable:1"),
    applySelectionInsets({
      left: 10,
      top: 16,
      width: 92,
      height: 26
    })
  );
  assert.deepEqual(spatial.getRect("editable-render:1"), {
    x: 10,
    y: 16,
    left: 10,
    top: 16,
    width: 92,
    height: 32,
    right: 102,
    bottom: 48
  });
});

test("editable spatial exposes tighter selection rect separate from render rect", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const textElement = makeEditableElement("text", {
    rect: {
      left: 10,
      top: 20,
      width: 80,
      height: 24
    },
    rangeRect: {
      left: 10,
      top: 16,
      width: 92,
      height: 32
    },
    textAscent: 26
  });
  const editableSpatial = initEditableSpatial({
    spatial,
    editableElements: [textElement],
    selectionBox: makeSelectionBox(),
    selectionElement: makeSelectionElement()
  });

  assert.deepEqual(
    editableSpatial.getSelectionRect(textElement),
    applySelectionInsets({
      left: 10,
      top: 16,
      width: 92,
      height: 26
    })
  );
});

test("destroy unregisters created spatial items", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial(frameQueue);
  const editableSpatial = initEditableSpatial({
    spatial,
    editableElements: [
      makeEditableElement("text")
    ],
    selectionBox: makeSelectionBox(),
    selectionElement: makeSelectionElement()
  });

  editableSpatial.destroy();

  assert.deepEqual(spatial.listItemIds(), []);
});

function makeFrameQueue() {
  return {
    requestAnimationFrame(callback) {
      return setTimeout(() => {
        callback(0);
      }, 0);
    },
    cancelAnimationFrame(timeoutId) {
      clearTimeout(timeoutId);
    }
  };
}

function makeEditableElement(kind, {
  rect = {
    left: 0,
    top: 0,
    width: 80,
    height: 24
  },
  rangeRect = null,
  textAscent = 0,
  lineCount = 1,
  clientWidth = rect.width,
  clientHeight = rect.height,
  scrollWidth = rect.width,
  scrollHeight = rect.height
} = {}) {
  return {
    dataset: {
      editableKind: kind
    },
    textContent: kind === "text" ? "Digitalisierung" : "",
    clientWidth,
    clientHeight,
    scrollWidth,
    scrollHeight,
    ownerDocument: {
      defaultView: {
        getComputedStyle() {
          return {
            font: 'normal 400 244px "Fraunces"'
          };
        }
      },
      createElement(tagName) {
        if (tagName !== "canvas") {
          return null;
        }

        return {
          getContext() {
            return {
              font: "",
              measureText() {
                return {
                  actualBoundingBoxAscent: textAscent
                };
              }
            };
          }
        };
      },
      createRange() {
        return {
          selectNodeContents() {},
          getClientRects() {
            return {
              length: lineCount
            };
          },
          getBoundingClientRect() {
            return rangeRect;
          }
        };
      }
    },
    getBoundingClientRect() {
      return {
        ...rect,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height
      };
    }
  };
}

function applySelectionInsets(rect) {
  const insets = EDITABLE_TEXT_RECT_INSETS.selection;
  const left = rect.left + insets.left;
  const top = rect.top + insets.top;
  const width = rect.width - insets.left - insets.right;
  const height = rect.height - insets.top - insets.bottom;

  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height
  };
}

function makeSelectionElement() {
  let selectedElement = null;
  let selectionListener = function selectionListener() {};

  return {
    getSelectedElement() {
      return selectedElement;
    },
    subscribe(listener) {
      selectionListener = listener;

      return function unsubscribe() {
        selectionListener = function selectionListener() {};
      };
    },
    emitSelection(nextSelectedElement) {
      selectedElement = nextSelectedElement;
      selectionListener({
        selectedElement
      });
    }
  };
}

function makeSelectionBox() {
  const handles = [
    makeHandle("north-west"),
    makeHandle("north-east"),
    makeHandle("south-west"),
    makeHandle("south-east")
  ];
  const selectionBoxElement = {
    dataset: {},
    querySelectorAll(selector) {
      if (selector !== ".resize-handle") {
        return [];
      }

      return handles;
    }
  };

  return {
    contains() {
      return false;
    },
    getElement() {
      return selectionBoxElement;
    }
  };
}

function makeDocument(pointElements) {
  const listeners = new Map();

  return {
    listeners,
    elementsFromPoint() {
      return pointElements;
    },
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type) {
      listeners.delete(type);
    }
  };
}

function makeHandle(handleName) {
  return {
    dataset: {
      handle: handleName
    }
  };
}

function makePointerElement(parent) {
  return {
    dataset: {
      editableKind: "text"
    },
    listeners: {},
    classList: {
      contains(name) {
        return name === "editable-element";
      }
    },
    style: {
      left: "",
      top: "",
      right: "",
      bottom: ""
    },
    offsetParent: parent,
    addEventListener(type, listener) {
      this.listeners[type] = listener;
    },
    setPointerCapture() {},
    getBoundingClientRect() {
      return {
        left: 20,
        top: 30
      };
    }
  };
}
