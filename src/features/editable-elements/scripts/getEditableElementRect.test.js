import assert from "node:assert/strict";
import test from "node:test";

import {
  EDITABLE_TEXT_RECT_INSETS,
  getEditableElementRect
} from "./getEditableElementRect.js";

test("non-text editable rect falls back to element rect", () => {
  const element = makeElement({
    editableKind: "image",
    rect: {
      left: 10,
      top: 20,
      width: 80,
      height: 24
    }
  });

  assert.deepEqual(getEditableElementRect(element), {
    x: 10,
    y: 20,
    left: 10,
    top: 20,
    width: 80,
    height: 24,
    right: 90,
    bottom: 44
  });
});

test("text editable rect expands to text content bounds", () => {
  const element = makeElement({
    editableKind: "text",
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

  assert.deepEqual(
    getEditableElementRect(element),
    applySelectionInsets({
      left: 10,
      top: 16,
      width: 92,
      height: 26
    })
  );
});

test("text editable rect keeps the tighter text height", () => {
  const element = makeElement({
    editableKind: "text",
    rect: {
      left: 10,
      top: 20,
      width: 92,
      height: 40
    },
    rangeRect: {
      left: 10,
      top: 18,
      width: 92,
      height: 24
    },
    textAscent: 20
  });

  assert.deepEqual(
    getEditableElementRect(element),
    applySelectionInsets({
      left: 10,
      top: 18,
      width: 92,
      height: 20
    })
  );
});

test("text editable rect scales the tighter text height during resize", () => {
  const element = makeElement({
    editableKind: "text",
    rect: {
      left: 10,
      top: 20,
      width: 92,
      height: 40
    },
    rangeRect: {
      left: 10,
      top: 18,
      width: 184,
      height: 48
    },
    textAscent: 20,
    scaleY: 2
  });

  assert.deepEqual(
    getEditableElementRect(element),
    applySelectionInsets({
      left: 10,
      top: 18,
      width: 184,
      height: 40
    })
  );
});

test("text editable rect expands for scroll overflow", () => {
  const element = makeElement({
    editableKind: "text",
    rect: {
      left: 10,
      top: 20,
      width: 80,
      height: 24
    },
    clientWidth: 80,
    clientHeight: 24,
    scrollWidth: 96,
    scrollHeight: 30,
    textAscent: 20
  });

  assert.deepEqual(getEditableElementRect(element), {
    x: 10,
    y: 20,
    left: 10,
    top: 20,
    width: 96,
    height: 24,
    right: 106,
    bottom: 44
  });
});

test("text editable rect keeps full height for multi-line text", () => {
  const element = makeElement({
    editableKind: "text",
    rect: {
      left: 10,
      top: 20,
      width: 80,
      height: 48
    },
    rangeRect: {
      left: 10,
      top: 16,
      width: 92,
      height: 50
    },
    textAscent: 24,
    lineCount: 2
  });

  assert.deepEqual(
    getEditableElementRect(element),
    applySelectionInsets({
      left: 10,
      top: 16,
      width: 92,
      height: 50
    })
  );
});

test("render profile keeps full text height for visible overflow", () => {
  const element = makeElement({
    editableKind: "text",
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

  assert.deepEqual(getEditableElementRect(element, {
    profile: "render"
  }), {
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

function makeElement({
  editableKind,
  rect,
  rangeRect = null,
  textAscent = 0,
  lineCount = 1,
  scaleY = 1,
  clientWidth = rect.width,
  clientHeight = rect.height,
  scrollWidth = rect.width,
  scrollHeight = rect.height
}) {
  return {
    dataset: {
      editableKind
    },
    textContent: editableKind === "text" ? "Digitalisierung" : "",
    clientWidth,
    clientHeight,
    scrollWidth,
    scrollHeight,
    ownerDocument: {
      defaultView: {
        getComputedStyle() {
          return {
            font: 'normal 400 244px "Fraunces"',
            getPropertyValue(name) {
              if (name === "--editable-scale-y") {
                return String(scaleY);
              }

              return "";
            }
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
