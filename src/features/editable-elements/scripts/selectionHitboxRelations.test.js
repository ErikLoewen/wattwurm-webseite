import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initEditableSpatial } from "./editableSpatial.js";
import { initSelectionHitboxRelations } from "./selectionHitboxRelations.js";

test("selection hitbox rules emit relation events and update selection box state", () => {
  const spatial = initSpatial();
  const selectedElement = makeEditableElement({
    left: 20,
    top: 30,
    width: 120,
    height: 40
  });
  const selectionBox = makeSelectionBox({
    boxRect: {
      left: 20,
      top: 30,
      width: 120,
      height: 40
    },
    handleRect: {
      left: 15,
      top: 25,
      width: 10,
      height: 10
    }
  });
  const selectionElement = makeSelectionElement();
  const relationEvents = [];

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  initEditableSpatial({
    spatial,
    editableElements: [selectedElement],
    selectionBox,
    selectionElement
  });
  initSelectionHitboxRelations({
    spatial,
    selectionBox
  });

  selectionElement.emitSelection(selectedElement);
  spatial.flush();

  assert.equal(selectionBox.getElement().dataset.overlapsEditableElement, "true");
  assert.equal(selectionBox.getElement().dataset.handleOverlapsEditableElement, "true");
  assert.equal(
    relationEvents.some((event) => {
      return event.ruleId === "resize-handle-overlaps-editable-element";
    }),
    true
  );
});

test("selection hitbox state clears on leave", () => {
  const spatial = initSpatial();
  const selectedElement = makeEditableElement({
    left: 20,
    top: 30,
    width: 120,
    height: 40
  });
  const selectionBox = makeSelectionBox({
    boxRect: {
      left: 20,
      top: 30,
      width: 120,
      height: 40
    },
    handleRect: {
      left: 15,
      top: 25,
      width: 10,
      height: 10
    }
  });
  const selectionElement = makeSelectionElement();
  const editableSpatial = initEditableSpatial({
    spatial,
    editableElements: [selectedElement],
    selectionBox,
    selectionElement
  });

  initSelectionHitboxRelations({
    spatial,
    selectionBox
  });

  selectionElement.emitSelection(selectedElement);
  spatial.flush();

  selectionBox.setBoxRect({
    left: 400,
    top: 400,
    width: 120,
    height: 40
  });
  selectionBox.setHandleRect({
    left: 395,
    top: 395,
    width: 10,
    height: 10
  });
  editableSpatial.scheduleSelectionUpdate(selectedElement);
  spatial.flush();

  assert.equal(selectionBox.getElement().dataset.overlapsEditableElement, undefined);
  assert.equal(selectionBox.getElement().dataset.handleOverlapsEditableElement, undefined);
});

test("destroy unregisters rules and unsubscribes", () => {
  let registerCalls = 0;
  let unregisterCalls = 0;
  let unsubscribeCalls = 0;
  const selectionBox = makeSelectionBox({
    boxRect: {
      left: 20,
      top: 30,
      width: 120,
      height: 40
    },
    handleRect: {
      left: 15,
      top: 25,
      width: 10,
      height: 10
    }
  });
  const relations = initSelectionHitboxRelations({
    spatial: {
      registerRule(ruleDef) {
        registerCalls += 1;

        return {
          id: ruleDef.id,
          unregister() {
            unregisterCalls += 1;
          }
        };
      },
      subscribe() {
        return function unsubscribe() {
          unsubscribeCalls += 1;
        };
      }
    },
    selectionBox
  });

  selectionBox.getElement().dataset.overlapsEditableElement = "true";
  selectionBox.getElement().dataset.handleOverlapsEditableElement = "true";

  relations.destroy();

  assert.equal(registerCalls, 2);
  assert.equal(unregisterCalls, 2);
  assert.equal(unsubscribeCalls, 1);
  assert.equal(selectionBox.getElement().dataset.overlapsEditableElement, undefined);
  assert.equal(selectionBox.getElement().dataset.handleOverlapsEditableElement, undefined);
});

function makeEditableElement({
  left,
  top,
  width,
  height
}) {
  return {
    dataset: {
      editableKind: "text"
    },
    getBoundingClientRect() {
      return {
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
      };
    }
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

function makeSelectionBox({
  boxRect,
  handleRect
}) {
  let currentBoxRect = boxRect;
  let currentHandleRect = handleRect;
  const handles = [
    makeHandle("north-west"),
    makeHandle("north-east"),
    makeHandle("south-west"),
    makeHandle("south-east")
  ];
  const selectionBoxElement = {
    dataset: {},
    classList: {
      add() {},
      remove() {},
      contains() {
        return false;
      }
    },
    querySelectorAll(selector) {
      if (selector !== ".resize-handle") {
        return [];
      }

      return handles;
    },
    getBoundingClientRect() {
      return {
        ...currentBoxRect,
        right: currentBoxRect.left + currentBoxRect.width,
        bottom: currentBoxRect.top + currentBoxRect.height
      };
    }
  };

  handles.forEach((handle) => {
    handle.getBoundingClientRect = function getBoundingClientRect() {
      return {
        ...currentHandleRect,
        right: currentHandleRect.left + currentHandleRect.width,
        bottom: currentHandleRect.top + currentHandleRect.height
      };
    };
  });

  return {
    getElement() {
      return selectionBoxElement;
    },
    setBoxRect(nextRect) {
      currentBoxRect = nextRect;
    },
    setHandleRect(nextRect) {
      currentHandleRect = nextRect;
    }
  };
}

function makeHandle(handleName) {
  return {
    dataset: {
      handle: handleName
    },
    classList: {
      add() {},
      remove() {},
      contains() {
        return false;
      }
    }
  };
}
