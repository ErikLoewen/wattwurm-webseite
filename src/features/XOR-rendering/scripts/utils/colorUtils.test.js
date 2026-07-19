import assert from "node:assert/strict";
import test from "node:test";

import {
  getElementTextColor,
  getSelectionUiColor
} from "./colorUtils.js";

test("getElementTextColor uses canvas fill when DOM color is transparent", () => {
  const savedGlobals = saveGlobals();

  globalThis.document = makeDocument();
  globalThis.window = makeWindow();
  globalThis.Element = FakeElement;

  try {
    const element = makeTextElement({
      computedStyle: {
        color: "transparent",
        "--canvas-fill": "rgb(255, 255, 255)"
      }
    });

    assert.deepEqual(getElementTextColor(element), {
      red: 255,
      green: 255,
      blue: 255
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("getElementTextColor falls back to canvas stroke when fill is transparent", () => {
  const savedGlobals = saveGlobals();

  globalThis.document = makeDocument();
  globalThis.window = makeWindow();
  globalThis.Element = FakeElement;

  try {
    const element = makeTextElement({
      computedStyle: {
        color: "transparent",
        "--canvas-fill": "transparent",
        "--canvas-stroke": "rgb(255, 255, 255)"
      }
    });

    assert.deepEqual(getElementTextColor(element), {
      red: 255,
      green: 255,
      blue: 255
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("getSelectionUiColor uses visible text color for text selection", () => {
  const savedGlobals = saveGlobals();

  globalThis.document = makeDocument();
  globalThis.window = makeWindow();
  globalThis.Element = FakeElement;

  try {
    const selectedElement = makeTextElement({
      computedStyle: {
        color: "transparent",
        "--canvas-fill": "rgb(255, 255, 255)"
      }
    });

    assert.deepEqual(getSelectionUiColor({
      selectionBoxElement: makeSelectionBoxElement(),
      selectedElement
    }), {
      red: 255,
      green: 255,
      blue: 255
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function makeDocument() {
  return {
    createElement(tagName) {
      if (tagName !== "canvas") {
        return new FakeElement(tagName);
      }

      return {
        getContext() {
          return makeParserContext();
        }
      };
    }
  };
}

function makeWindow() {
  return {
    getComputedStyle(element) {
      return makeComputedStyle(element?.computedStyle || {});
    }
  };
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName).toUpperCase();
    this.dataset = {};
    this.computedStyle = {};
  }
}

function makeTextElement({
  computedStyle = {}
} = {}) {
  const element = new FakeElement("span");

  element.dataset.editableKind = "text";
  element.computedStyle = computedStyle;

  return element;
}

function makeSelectionBoxElement({
  computedStyle = {}
} = {}) {
  const element = new FakeElement("div");

  element.computedStyle = computedStyle;

  return element;
}

function makeComputedStyle(styleMap) {
  return {
    color: styleMap.color || "",
    getPropertyValue(name) {
      return styleMap[name] || "";
    }
  };
}

function makeParserContext() {
  let fillStyle = "rgb(255, 255, 255)";

  return {
    set fillStyle(value) {
      fillStyle = String(value);
    },
    get fillStyle() {
      return fillStyle;
    }
  };
}

function saveGlobals() {
  return {
    document: globalThis.document,
    window: globalThis.window,
    Element: globalThis.Element
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("window", savedGlobals.window);
  restoreGlobal("Element", savedGlobals.Element);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
