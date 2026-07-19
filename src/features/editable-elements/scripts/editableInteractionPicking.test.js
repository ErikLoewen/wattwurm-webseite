import assert from "node:assert/strict";
import test from "node:test";

import {
  findEditableInteractionCandidateFromPoint
} from "./editableInteractionPicking.js";

test("picking returns the first editable candidate by default", () => {
  const element = makeEditableElement();
  const documentNode = makeDocument([
    element
  ]);

  assert.equal(
    findEditableInteractionCandidateFromPoint({
      documentNode,
      event: makeEvent(element),
      editableElements: [element]
    }),
    element
  );
});

test("picking skips locked candidates and continues below", () => {
  const lockedElement = makeEditableElement({
    editableInteraction: "locked"
  });
  const lowerElement = makeEditableElement();
  const documentNode = makeDocument([
    lockedElement,
    lowerElement
  ]);

  assert.equal(
    findEditableInteractionCandidateFromPoint({
      documentNode,
      event: makeEvent(lockedElement),
      editableElements: [
        lockedElement,
        lowerElement
      ]
    }),
    lowerElement
  );
});

test("picking ignores candidates outside the current editable list", () => {
  const staleElement = makeEditableElement();
  const documentNode = makeDocument([
    staleElement
  ]);

  assert.equal(
    findEditableInteractionCandidateFromPoint({
      documentNode,
      event: makeEvent(staleElement),
      editableElements: []
    }),
    null
  );
});

test("picking can find an editable ancestor", () => {
  const editableElement = makeEditableElement();
  const childElement = makeElement();

  childElement.parentNode = editableElement;

  const documentNode = makeDocument([
    childElement
  ]);

  assert.equal(
    findEditableInteractionCandidateFromPoint({
      documentNode,
      event: makeEvent(childElement),
      editableElements: [editableElement]
    }),
    editableElement
  );
});

function makeDocument(elements) {
  return {
    elementsFromPoint() {
      return elements;
    }
  };
}

function makeEvent(target) {
  return {
    target,
    clientX: 10,
    clientY: 20
  };
}

function makeEditableElement(dataset = {}) {
  return {
    ...makeElement(dataset),
    classList: makeClassList(["editable-element"])
  };
}

function makeElement(dataset = {}) {
  return {
    dataset,
    parentNode: null,
    classList: makeClassList()
  };
}

function makeClassList(initialClasses = []) {
  const classes = new Set(initialClasses);

  return {
    contains(name) {
      return classes.has(name);
    }
  };
}
