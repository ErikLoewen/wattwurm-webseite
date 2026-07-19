import assert from "node:assert/strict";
import test from "node:test";

import { EDITABLE_TEXT_RECT_INSETS } from "./getEditableElementRect.js";
import { initSelectionBox } from "./selectionBox.js";

test("selection box can use provided rect", () => {
  const savedGlobals = saveGlobals();
  const body = {
    append() {}
  };
  const document = makeDocument(body);

  globalThis.document = document;
  globalThis.window = {
    scrollX: 5,
    scrollY: 7
  };

  try {
    const selectionBox = initSelectionBox();
    const element = {
      getBoundingClientRect() {
        throw new Error("direct rect read should be skipped");
      }
    };

    selectionBox.update(element, {
      left: 20,
      top: 30,
      width: 80,
      height: 24
    });

    assert.equal(selectionBox.getElement().style.left, "25px");
    assert.equal(selectionBox.getElement().style.top, "37px");
    assert.equal(selectionBox.getElement().style.width, "80px");
    assert.equal(selectionBox.getElement().style.height, "24px");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection box falls back to direct rect read", () => {
  const savedGlobals = saveGlobals();
  const body = {
    append() {}
  };
  const document = makeDocument(body);

  globalThis.document = document;
  globalThis.window = {
    scrollX: 2,
    scrollY: 3
  };

  try {
    const selectionBox = initSelectionBox();
    const element = {
      getBoundingClientRect() {
        return {
          left: 11,
          top: 13,
          width: 90,
          height: 28
        };
      }
    };

    selectionBox.update(element);

    assert.equal(selectionBox.getElement().style.left, "13px");
    assert.equal(selectionBox.getElement().style.top, "16px");
    assert.equal(selectionBox.getElement().style.width, "90px");
    assert.equal(selectionBox.getElement().style.height, "28px");
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection box fallback expands text bounds when text rect is larger", () => {
  const savedGlobals = saveGlobals();
  const body = {
    append() {}
  };
  const document = makeDocument(body);

  globalThis.document = document;
  globalThis.window = {
    scrollX: 2,
    scrollY: 3
  };

  try {
    const selectionBox = initSelectionBox();
    const element = {
      dataset: {
        editableKind: "text"
      },
      textContent: "Digitalisierung",
      clientWidth: 90,
      clientHeight: 28,
      scrollWidth: 98,
      scrollHeight: 31,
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
                measureText() {
                  return {
                    actualBoundingBoxAscent: 26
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
                length: 1
              };
            },
            getBoundingClientRect() {
              return {
                left: 11,
                top: 10,
                width: 98,
                height: 34
              };
            }
          };
        }
      },
      getBoundingClientRect() {
        return {
          left: 11,
          top: 13,
          width: 90,
          height: 28
        };
      }
    };

    selectionBox.update(element);

    const expectedRect = applySelectionInsets({
      left: 11,
      top: 10,
      width: 98,
      height: 26
    });

    assert.equal(selectionBox.getElement().style.left, `${expectedRect.left + 2}px`);
    assert.equal(selectionBox.getElement().style.top, `${expectedRect.top + 3}px`);
    assert.equal(selectionBox.getElement().style.width, `${expectedRect.width}px`);
    assert.equal(selectionBox.getElement().style.height, `${expectedRect.height}px`);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection box keeps text selection tight when element height is larger", () => {
  const savedGlobals = saveGlobals();
  const body = {
    append() {}
  };
  const document = makeDocument(body);

  globalThis.document = document;
  globalThis.window = {
    scrollX: 2,
    scrollY: 3
  };

  try {
    const selectionBox = initSelectionBox();
    const element = {
      dataset: {
        editableKind: "text"
      },
      textContent: "Digitalisierung",
      clientWidth: 92,
      clientHeight: 40,
      scrollWidth: 92,
      scrollHeight: 52,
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
                measureText() {
                  return {
                    actualBoundingBoxAscent: 20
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
                length: 1
              };
            },
            getBoundingClientRect() {
              return {
                left: 11,
                top: 9,
                width: 92,
                height: 24
              };
            }
          };
        }
      },
      getBoundingClientRect() {
        return {
          left: 11,
          top: 12,
          width: 92,
          height: 40
        };
      }
    };

    selectionBox.update(element);

    const expectedRect = applySelectionInsets({
      left: 11,
      top: 9,
      width: 92,
      height: 20
    });

    assert.equal(selectionBox.getElement().style.left, `${expectedRect.left + 2}px`);
    assert.equal(selectionBox.getElement().style.top, `${expectedRect.top + 3}px`);
    assert.equal(selectionBox.getElement().style.width, `${expectedRect.width}px`);
    assert.equal(selectionBox.getElement().style.height, `${expectedRect.height}px`);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("selection box destroy removes element", () => {
  const savedGlobals = saveGlobals();
  const body = {
    append() {}
  };
  const document = makeDocument(body);

  globalThis.document = document;
  globalThis.window = {
    scrollX: 0,
    scrollY: 0
  };

  try {
    const selectionBox = initSelectionBox();

    selectionBox.destroy();

    assert.equal(selectionBox.getElement().removed, true);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function makeDocument(body) {
  return {
    body,
    createElement() {
      return makeElement();
    }
  };
}

function makeElement() {
  const classNames = new Set();

  return {
    dataset: {},
    style: {},
    children: [],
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
    },
    append(child) {
      this.children.push(child);
    },
    remove() {
      this.removed = true;
    },
    contains() {
      return false;
    }
  };
}

function applySelectionInsets(rect) {
  const insets = EDITABLE_TEXT_RECT_INSETS.selection;

  return {
    left: rect.left + insets.left,
    top: rect.top + insets.top,
    width: rect.width - insets.left - insets.right,
    height: rect.height - insets.top - insets.bottom
  };
}

function saveGlobals() {
  return {
    document: globalThis.document,
    window: globalThis.window
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("window", savedGlobals.window);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
