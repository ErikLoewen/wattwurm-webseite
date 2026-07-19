import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initFontToolbar } from "./fontToolbar.js";

test("flat font control is created inside the selection box for text selection", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const selectedElement = makeSelectedTextElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(selectedElement);

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering: makeXorRendering()
    });
    const toolbar = fontToolbar.getElement();
    const labelElement = toolbar.querySelector("[data-font-control-label]");
    const fontNameElement = toolbar.querySelector("[data-font-control-name]");
    const previousButton = toolbar.querySelector("[data-font-prev]");
    const nextButton = toolbar.querySelector("[data-font-next]");

    assert.equal(toolbar.parentNode, selectionBox.getElement());
    assert.equal(toolbar.dataset.fontControl, "true");
    assert.equal(toolbar.classList.contains("hidden"), false);
    assert.equal(toolbar.style["--font-controls-text"], undefined);
    assert.equal(labelElement.dataset.xorText, "true");
    assert.equal(labelElement.textContent, "FONT:");
    assert.equal(fontNameElement.dataset.xorText, "true");
    assert.equal(fontNameElement.textContent, "Default");
    assert.equal(fontNameElement.style.fontFamily, undefined);
    assert.equal(previousButton.dataset.xorText, "true");
    assert.equal(previousButton.textContent, "▴");
    assert.equal(previousButton.ariaLabel, "Previous font");
    assert.equal(nextButton.dataset.xorText, "true");
    assert.equal(nextButton.textContent, "▾");
    assert.equal(nextButton.ariaLabel, "Next font");

    fontToolbar.destroy();
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("wheel over the font control cycles fonts and updates the name", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const selectedElement = makeSelectedTextElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(selectedElement);

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering: makeXorRendering()
    });
    const toolbar = fontToolbar.getElement();
    const fontNameElement = toolbar.querySelector("[data-font-control-name]");
    let defaultPrevented = false;
    let propagationStopped = false;

    toolbar.listeners.get("wheel")({
      deltaY: 1,
      preventDefault() {
        defaultPrevented = true;
      },
      stopPropagation() {
        propagationStopped = true;
      }
    });

    assert.equal(defaultPrevented, true);
    assert.equal(propagationStopped, true);
    assert.equal(
      selectedElement.style.fontFamily,
      '"Space Grotesk", Arial, Helvetica, sans-serif'
    );
    assert.equal(fontNameElement.textContent, "Space Grotesk");
    assert.equal(fontNameElement.style.fontFamily, undefined);

    fontToolbar.destroy();
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("arrow buttons switch fonts and schedule selection ui spatial update", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const selectedElement = makeSelectedTextElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(selectedElement);
  const xorRendering = makeXorRendering();

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const spatial = initSpatial();

    spatial.registerItem({
      id: "editable:7",
      roles: ["editable-element", "xor-text"],
      element: selectedElement
    });
    spatial.registerItem({
      id: "selection-box",
      roles: ["selection-ui"],
      getRect() {
        return makeRect(10, 20, 80, 24);
      }
    });
    spatial.registerItem({
      id: "selection-handle:north-west",
      roles: ["selection-ui", "resize-handle"],
      getRect() {
        return makeRect(5, 15, 10, 10);
      }
    });

    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering,
      spatial
    });
    const toolbar = fontToolbar.getElement();
    const previousButton = toolbar.querySelector("[data-font-action='previous']");
    const nextButton = toolbar.querySelector("[data-font-action='next']");
    const fontNameElement = toolbar.querySelector("[data-font-control-name]");

    spatial.flush();

    nextButton.listeners.get("click")(makeEvent());

    let event = spatial.flush();

    assert.equal(selectionBox.updateCalls, 1);
    assert.equal(event.ids.includes("selection-box"), true);
    assert.equal(event.ids.includes("selection-handle:north-west"), true);
    assert.equal(event.ids.includes("editable:7"), true);
    assert.equal(event.ids.includes("font-toolbar"), true);
    assert.equal(event.ids.includes("font-toolbar:label"), true);
    assert.equal(event.ids.includes("font-toolbar:name"), true);
    assert.equal(event.ids.includes("font-toolbar:previous"), true);
    assert.equal(event.ids.includes("font-toolbar:next"), true);
    assert.equal(fontNameElement.textContent, "Space Grotesk");
    assert.equal(xorRendering.renderCalls, 1);

    previousButton.listeners.get("click")(makeEvent());

    event = spatial.flush();

    assert.equal(fontNameElement.textContent, "Default");
    assert.equal(event.ids.includes("font-toolbar"), true);

    fontToolbar.destroy();
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("toolbar hides for non-text selection and updates when selection changes", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const textElement = makeSelectedTextElement({
    fontFamily: '"Creepster", cursive',
    localId: "7"
  });
  const otherTextElement = makeSelectedTextElement({
    fontFamily: '"Anton", sans-serif',
    localId: "8"
  });
  const nonTextElement = makeSelectedNonTextElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(nonTextElement);

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering: makeXorRendering()
    });
    const toolbar = fontToolbar.getElement();
    const fontNameElement = toolbar.querySelector("[data-font-control-name]");

    assert.equal(toolbar.classList.contains("hidden"), true);

    selectionElement.emitSelection(textElement);

    assert.equal(toolbar.classList.contains("hidden"), false);
    assert.equal(toolbar.style["--font-controls-text"], undefined);
    assert.equal(fontNameElement.textContent, "Creepster");

    selectionElement.emitSelection(otherTextElement);

    assert.equal(toolbar.style["--font-controls-text"], undefined);
    assert.equal(fontNameElement.textContent, "Anton");

    selectionElement.emitSelection(nonTextElement);

    assert.equal(toolbar.classList.contains("hidden"), true);
    assert.equal(toolbar.style["--font-controls-text"], undefined);

    fontToolbar.destroy();
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("toolbar hides and does not edit locked text selection", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const selectedElement = makeSelectedTextElement({
    editableInteraction: "locked"
  });
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(selectedElement);

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering: makeXorRendering()
    });
    const toolbar = fontToolbar.getElement();

    toolbar.listeners.get("wheel")({
      deltaY: 1,
      preventDefault() {},
      stopPropagation() {}
    });

    assert.equal(toolbar.classList.contains("hidden"), true);
    assert.equal(selectedElement.style.fontFamily, "");

    fontToolbar.destroy();
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("destroy removes listeners and toolbar DOM node", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const selectedElement = makeSelectedTextElement();
  const selectionBox = makeSelectionBox();
  const selectionElement = makeSelectionElement(selectedElement);

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering: makeXorRendering()
    });
    const toolbar = fontToolbar.getElement();
    const previousButton = toolbar.querySelector("[data-font-action='previous']");
    const nextButton = toolbar.querySelector("[data-font-action='next']");

    assert.equal(toolbar.listeners.has("wheel"), true);
    assert.equal(previousButton.listeners.has("click"), true);
    assert.equal(nextButton.listeners.has("click"), true);

    fontToolbar.destroy();

    assert.equal(toolbar.parentNode, null);
    assert.equal(toolbar.listeners.has("wheel"), false);
    assert.equal(previousButton.listeners.has("click"), false);
    assert.equal(nextButton.listeners.has("click"), false);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

test("toolbar color stays CSS-driven for transparent selected text", () => {
  const savedGlobals = saveGlobals();
  const document = makeDocument();
  const selectedElement = makeSelectedTextElement({
    color: "",
    computedColor: "transparent"
  });
  const selectionBox = makeSelectionBox({
    borderColor: "rgb(255, 255, 255)"
  });
  const selectionElement = makeSelectionElement(selectedElement);

  globalThis.document = document;
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = makeGetComputedStyle();

  try {
    const fontToolbar = initFontToolbar({
      selectionElement,
      selectionBox,
      xorRendering: makeXorRendering()
    });
    const toolbar = fontToolbar.getElement();

    assert.equal(toolbar.style["--font-controls-text"], undefined);

    fontToolbar.destroy();
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function makeDocument() {
  return {
    fonts: null,
    createElement(tagName) {
      return new FakeElement(tagName);
    }
  };
}

function makeSelectionBox({
  borderColor = "rgb(255, 255, 255)"
} = {}) {
  const selectionBoxElement = new FakeElement("div");

  selectionBoxElement.style.borderColor = borderColor;

  return {
    updateCalls: 0,
    getElement() {
      return selectionBoxElement;
    },
    update() {
      this.updateCalls += 1;
    }
  };
}

function makeSelectionElement(initialSelectedElement = null) {
  let selectedElement = initialSelectedElement;
  let listener = function listener() {};

  return {
    getSelectedElement() {
      return selectedElement;
    },
    subscribe(nextListener) {
      listener = nextListener;

      return function unsubscribe() {
        listener = function listener() {};
      };
    },
    emitSelection(nextSelectedElement) {
      selectedElement = nextSelectedElement;
      listener({
        selectedElement
      });
    }
  };
}

function makeXorRendering() {
  return {
    renderCalls: 0,
    scheduleRender() {
      this.renderCalls += 1;
    }
  };
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName).toUpperCase();
    this.type = "";
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.textContent = "";
    this.title = "";
    this.ariaLabel = "";
    this.listeners = new Map();
    this.classList = makeClassList();
    this.style = makeStyle();
  }

  append(...children) {
    children.forEach((child) => {
      this.children.push(child);
      child.parentNode = this;
    });
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  querySelectorAll(selector) {
    const matches = [];

    this.walkChildren((child) => {
      if (matchesSelector(child, selector)) {
        matches.push(child);
      }
    });

    return matches;
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  removeEventListener(type) {
    this.listeners.delete(type);
  }

  getBoundingClientRect() {
    return {
      left: 12,
      top: 24,
      width: 120,
      height: 32,
      right: 132,
      bottom: 56
    };
  }

  remove() {
    if (!this.parentNode) {
      return;
    }

    this.parentNode.children = this.parentNode.children.filter((child) => {
      return child !== this;
    });
    this.parentNode = null;
  }

  walkChildren(visitor) {
    this.children.forEach((child) => {
      visitor(child);
      child.walkChildren?.(visitor);
    });
  }
}

function makeSelectedTextElement({
  fontFamily = "",
  localId = "7",
  color = "rgb(255, 0, 0)",
  computedColor = "",
  editableInteraction = undefined
} = {}) {
  const element = new FakeElement("p");

  element.dataset.editableKind = "text";
  element.dataset.spatialLocalId = localId;

  if (editableInteraction !== undefined) {
    element.dataset.editableInteraction = editableInteraction;
  }

  element.style.fontFamily = fontFamily;
  element.style.color = color;
  element.computedStyle = {
    color: computedColor
  };

  return element;
}

function makeSelectedNonTextElement() {
  const element = new FakeElement("img");

  element.dataset.editableKind = "image";
  element.dataset.spatialLocalId = "11";

  return element;
}

function makeRect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height
  };
}

function makeEvent() {
  return {
    preventDefault() {},
    stopPropagation() {}
  };
}

function makeStyle() {
  return {
    setProperty(name, value) {
      this[name] = value;
    },
    getPropertyValue(name) {
      return this[name] || "";
    }
  };
}

function makeClassList() {
  const classNames = new Set();

  return {
    add(...names) {
      names.forEach((name) => {
        classNames.add(name);
      });
    },
    remove(...names) {
      names.forEach((name) => {
        classNames.delete(name);
      });
    },
    contains(name) {
      return classNames.has(name);
    }
  };
}

function matchesSelector(element, selector) {
  if (selector.startsWith(".")) {
    return element.classList.contains(selector.slice(1));
  }

  if (selector.startsWith("[data-")) {
    const match = selector.match(/^\[data-([a-z-]+)(=['"]([^'"]+)['"])?\]$/);

    if (!match) {
      return false;
    }

    const datasetKey = toDatasetKey(match[1]);
    const expectedValue = match[3];
    const currentValue = element.dataset[datasetKey];

    if (expectedValue === undefined) {
      return currentValue !== undefined;
    }

    return currentValue === expectedValue;
  }

  return element.tagName.toLowerCase() === selector.toLowerCase();
}

function toDatasetKey(attributeName) {
  return attributeName.replace(/-([a-z])/g, (_, char) => {
    return char.toUpperCase();
  });
}

function saveGlobals() {
  return {
    document: globalThis.document,
    Element: globalThis.Element,
    getComputedStyle: globalThis.getComputedStyle
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("Element", savedGlobals.Element);
  restoreGlobal("getComputedStyle", savedGlobals.getComputedStyle);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}

function makeGetComputedStyle() {
  return function getComputedStyle(element) {
    return {
      color: element?.computedStyle?.color || element?.style?.color || "",
      borderColor: element?.computedStyle?.borderColor || element?.style?.borderColor || ""
    };
  };
}
