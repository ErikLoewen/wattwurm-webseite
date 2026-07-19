import assert from "node:assert/strict";
import test from "node:test";

import { initSelectionElement } from "./selectionElement.js";

test("selection updates selection box before cached rect read", () => {
  const savedGlobals = saveGlobals();
  const firstElement = makeEditableElement();
  const secondElement = makeEditableElement();
  const selectionBox = makeSelectionBox();
  const cachedRect = {
    left: 10,
    top: 20,
    width: 80,
    height: 24
  };

  globalThis.document = makeDocument();
  globalThis.Element = class Element {};

  try {
    const selectionElement = initSelectionElement({
      editableElements: [firstElement, secondElement],
      editableSelector: ".editable-element",
      selectionBox
    });

    selectionElement.setSelectionRectReader(() => {
      assert.equal(selectionBox.updateCalls.length, 1);

      return cachedRect;
    });

    selectionElement.selectElement(firstElement);

    assert.equal(selectionBox.updateCalls.length, 2);
    assert.equal(selectionBox.updateCalls[0].rect, undefined);
    assert.equal(selectionBox.updateCalls[1].rect, cachedRect);
    assert.equal(firstElement.classList.contains("is-selected"), true);
    assert.equal(secondElement.classList.contains("hidden"), false);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("switching selection keeps the first element selectable", () => {
  const savedGlobals = saveGlobals();
  const firstElement = makeEditableElement();
  const secondElement = makeEditableElement();

  globalThis.document = makeDocument();
  globalThis.Element = class Element {};

  try {
    const selectionElement = initSelectionElement({
      editableElements: [firstElement, secondElement],
      editableSelector: ".editable-element",
      selectionBox: makeSelectionBox()
    });

    selectionElement.selectElement(firstElement);
    selectionElement.selectElement(secondElement);
    selectionElement.selectElement(firstElement);

    assert.equal(selectionElement.getSelectedElement(), firstElement);
    assert.equal(firstElement.classList.contains("is-selected"), true);
    assert.equal(secondElement.classList.contains("is-selected"), false);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("locked element cannot be selected or receive selection box", () => {
  const savedGlobals = saveGlobals();
  const lockedElement = makeEditableElement({
    editableInteraction: "locked"
  });
  const selectionBox = makeSelectionBox();

  globalThis.document = makeDocument();
  globalThis.Element = class Element {};

  try {
    const selectionElement = initSelectionElement({
      editableElements: [lockedElement],
      editableSelector: ".editable-element",
      selectionBox
    });

    assert.equal(selectionElement.selectElement(lockedElement), false);
    assert.equal(selectionElement.getSelectedElement(), null);
    assert.equal(lockedElement.classList.contains("is-selected"), false);
    assert.equal(selectionBox.updateCalls.length, 0);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("picking continues past a locked editable candidate", () => {
  const savedGlobals = saveGlobals();
  const lockedElement = makeEditableElement({
    editableInteraction: "locked"
  });
  const lowerElement = makeEditableElement();
  const document = makeDocument([
    lockedElement,
    lowerElement
  ]);

  globalThis.document = document;
  globalThis.Element = class Element {};

  try {
    const selectionElement = initSelectionElement({
      editableElements: [
        lockedElement,
        lowerElement
      ],
      editableSelector: ".editable-element",
      selectionBox: makeSelectionBox()
    });

    document.listeners.get("click")({
      target: lockedElement,
      clientX: 10,
      clientY: 20
    });

    assert.equal(selectionElement.getSelectedElement(), lowerElement);
    assert.equal(lockedElement.classList.contains("is-selected"), false);
    assert.equal(lowerElement.classList.contains("is-selected"), true);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("runtime unlock restores normal selection", () => {
  const savedGlobals = saveGlobals();
  const element = makeEditableElement({
    editableInteraction: "locked"
  });

  globalThis.document = makeDocument();
  globalThis.Element = class Element {};

  try {
    const selectionElement = initSelectionElement({
      editableElements: [element],
      editableSelector: ".editable-element",
      selectionBox: makeSelectionBox()
    });

    selectionElement.selectElement(element);
    delete element.dataset.editableInteraction;
    selectionElement.selectElement(element);

    assert.equal(selectionElement.getSelectedElement(), element);
    assert.equal(element.classList.contains("is-selected"), true);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function makeSelectionBox() {
  return {
    updateCalls: [],
    update(element, rect) {
      this.updateCalls.push({
        element,
        rect
      });
    },
    hide() {},
    contains() {
      return false;
    }
  };
}

function makeEditableElement(dataset = {}) {
  const classNames = new Set();
  const listeners = new Map();

  classNames.add("editable-element");

  return {
    dataset,
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
    classList: {
      add(name) {
        classNames.add(name);
      },
      remove(name) {
        classNames.delete(name);
      },
      contains(name) {
        return classNames.has(name);
      }
    }
  };
}

function makeDocument(pointElements = []) {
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

function saveGlobals() {
  return {
    document: globalThis.document,
    Element: globalThis.Element
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("Element", savedGlobals.Element);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
