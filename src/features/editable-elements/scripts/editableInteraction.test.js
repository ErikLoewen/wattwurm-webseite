import assert from "node:assert/strict";
import test from "node:test";

import {
  EDITABLE_INTERACTION_EDITABLE,
  EDITABLE_INTERACTION_LOCKED,
  getEditableInteractionMode,
  isEditableInteractionAllowed,
  isEditableInteractionLocked
} from "./editableInteraction.js";

test("missing interaction state defaults to editable", () => {
  const element = makeElement();

  assert.equal(
    getEditableInteractionMode(element),
    EDITABLE_INTERACTION_EDITABLE
  );
  assert.equal(isEditableInteractionAllowed(element), true);
  assert.equal(isEditableInteractionLocked(element), false);
});

test("explicit editable interaction remains editable", () => {
  const element = makeElement({
    editableInteraction: "editable"
  });

  assert.equal(
    getEditableInteractionMode(element),
    EDITABLE_INTERACTION_EDITABLE
  );
});

test("locked interaction disables editor interaction", () => {
  const element = makeElement({
    editableInteraction: "locked"
  });

  assert.equal(
    getEditableInteractionMode(element),
    EDITABLE_INTERACTION_LOCKED
  );
  assert.equal(isEditableInteractionAllowed(element), false);
  assert.equal(isEditableInteractionLocked(element), true);
});

test("present invalid interaction values fail closed as locked", () => {
  [
    "",
    "LOCKED",
    "drag-only",
    "unknown"
  ].forEach((editableInteraction) => {
    const element = makeElement({
      editableInteraction
    });

    assert.equal(
      getEditableInteractionMode(element),
      EDITABLE_INTERACTION_LOCKED
    );
    assert.equal(isEditableInteractionAllowed(element), false);
  });
});

test("missing element is not interaction allowed", () => {
  assert.equal(isEditableInteractionAllowed(null), false);
});

function makeElement(dataset = {}) {
  return {
    dataset
  };
}
