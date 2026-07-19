import assert from "node:assert/strict";
import test from "node:test";

import {
  initEditableInteractionState
} from "./editableInteractionState.js";

test("runtime lock clears active editor state", () => {
  const element = makeEditableElement();
  const calls = [];
  const selectionElement = makeSelectionElement(element, calls);
  const dragElement = makeCancelable("drag", calls);
  const resizeElement = makeCancelable("resize", calls);
  const editableSpatial = makeEditableSpatial(calls);
  const interactionState = initEditableInteractionState({
    selectionElement,
    dragElement,
    resizeElement,
    editableSpatial,
    getEditableElements() {
      return [element];
    }
  });

  element.dataset.editableInteraction = "locked";

  assert.equal(interactionState.syncElement(element), true);
  assert.equal(selectionElement.getSelectedElement(), null);
  assert.equal(element.classList.contains("is-selected"), false);
  assert.deepEqual(calls, [
    "drag:cancel",
    "resize:cancel",
    "selection:deselect",
    "spatial:element",
    "spatial:selection"
  ]);
});

test("runtime unlock schedules element update without clearing selection", () => {
  const element = makeEditableElement({
    editableInteraction: "editable"
  });
  const calls = [];
  const interactionState = initEditableInteractionState({
    selectionElement: makeSelectionElement(element, calls),
    dragElement: makeCancelable("drag", calls),
    resizeElement: makeCancelable("resize", calls),
    editableSpatial: makeEditableSpatial(calls),
    getEditableElements() {
      return [element];
    }
  });

  assert.equal(interactionState.syncElement(element), false);
  assert.deepEqual(calls, ["spatial:element"]);
});

test("destroy disconnects the interaction observer", () => {
  const disconnectCalls = [];
  const observerClass = makeMutationObserverClass(disconnectCalls);
  const interactionState = initEditableInteractionState({
    selectionElement: makeSelectionElement(null, []),
    getEditableElements() {
      return [];
    },
    documentNode: {
      body: {}
    },
    MutationObserverClass: observerClass
  });

  interactionState.destroy();

  assert.deepEqual(disconnectCalls, ["disconnect"]);
});

function makeSelectionElement(initialElement, calls) {
  let selectedElement = initialElement;

  return {
    getSelectedElement() {
      return selectedElement;
    },
    deselectElement() {
      calls.push("selection:deselect");
      selectedElement?.classList?.remove?.("is-selected");
      selectedElement = null;
    }
  };
}

function makeCancelable(name, calls) {
  return {
    [`cancel${capitalize(name)}`]() {
      calls.push(`${name}:cancel`);
      return true;
    }
  };
}

function makeEditableSpatial(calls) {
  return {
    scheduleElementUpdate() {
      calls.push("spatial:element");
    },
    scheduleSelectionUpdate() {
      calls.push("spatial:selection");
    }
  };
}

function makeMutationObserverClass(disconnectCalls) {
  return class FakeMutationObserver {
    observe() {}

    disconnect() {
      disconnectCalls.push("disconnect");
    }
  };
}

function makeEditableElement(dataset = {}) {
  const classList = makeClassList([
    "editable-element",
    "is-selected"
  ]);

  return {
    dataset,
    classList
  };
}

function makeClassList(initialClasses = []) {
  const classes = new Set(initialClasses);

  return {
    add(name) {
      classes.add(name);
    },
    remove(name) {
      classes.delete(name);
    },
    contains(name) {
      return classes.has(name);
    }
  };
}

function capitalize(value) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
