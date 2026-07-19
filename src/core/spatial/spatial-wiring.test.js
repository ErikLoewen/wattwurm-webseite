import assert from "node:assert/strict";
import {
  after,
  before,
  test
} from "node:test";

import { createServer } from "vite";

import { initSpatial } from "./index.js";

let viteServer = null;

before(async () => {
  viteServer = await createServer({
    appType: "custom",
    logLevel: "error",
    server: {
      hmr: false,
      middlewareMode: true
    }
  });
});

after(async () => {
  if (viteServer) {
    await viteServer.close();
  }
});

test("spatial instance can be created", () => {
  const spatial = initSpatial();

  assert.equal(typeof spatial.registerItem, "function");
  assert.equal(typeof spatial.scheduleUpdate, "function");

  spatial.destroy();
});

test("editable-elements init works with and without spatial", async () => {
  const featureModule = await loadModule("/src/features/editable-elements/index.js");

  await withFakeDom(async () => {
    const withoutSpatial = featureModule.initEditableElementsFeature();
    const withSpatial = featureModule.initEditableElementsFeature({
      spatial: initSpatial()
    });

    assert.equal(typeof withoutSpatial.getEditableElements, "function");
    assert.equal(typeof withoutSpatial.refreshEditableElements, "function");
    assert.equal(typeof withoutSpatial.destroy, "function");
    assert.equal(typeof withSpatial.getEditableElements, "function");
    assert.equal(typeof withSpatial.refreshEditableElements, "function");
    assert.equal(typeof withSpatial.destroy, "function");
  });
});

test("editable-elements destroy clears spatial items and allows reinit", async () => {
  const featureModule = await loadModule("/src/features/editable-elements/index.js");

  await withFakeDom(async () => {
    const spatial = initSpatial();
    const firstFeature = featureModule.initEditableElementsFeature({
      spatial
    });

    assert.deepEqual(spatial.listItemIds(), [
      "selection-box",
      "selection-handle:north-west",
      "selection-handle:north-east",
      "selection-handle:south-west",
      "selection-handle:south-east"
    ]);

    firstFeature.destroy();

    assert.deepEqual(spatial.listItemIds(), []);

    const secondFeature = featureModule.initEditableElementsFeature({
      spatial
    });

    assert.equal(typeof secondFeature.destroy, "function");

    secondFeature.destroy();
  });
});

test("font-controls init works with and without spatial", async () => {
  const featureModule = await loadModule("/src/features/font-controls/index.js");

  await withFakeDom(async () => {
    const baseDependencies = {
      selectionElement: makeSelectionElement(),
      selectionBox: makeSelectionBox(),
      xorRendering: makeXorRendering()
    };

    const withoutSpatial = featureModule.initFontControls(baseDependencies);
    const withSpatial = featureModule.initFontControls({
      ...baseDependencies,
      spatial: initSpatial()
    });

    assert.equal(typeof withoutSpatial.getElement, "function");
    assert.equal(typeof withoutSpatial.refresh, "function");
    assert.equal(typeof withSpatial.getElement, "function");
    assert.equal(typeof withSpatial.refresh, "function");
  });
});

test("xor-rendering init works with and without spatial", async () => {
  const featureModule = await loadModule("/src/features/XOR-rendering/index.js");

  await withFakeDom(async ({ root }) => {
    const baseDependencies = {
      root,
      editableElements: [],
      selectionBox: makeSelectionBox(),
      selectionElement: makeSelectionElement()
    };

    const withoutSpatial = featureModule.initXorRendering(baseDependencies);
    const withSpatial = featureModule.initXorRendering({
      ...baseDependencies,
      spatial: initSpatial()
    });

    assert.equal(typeof withoutSpatial.render, "function");
    assert.equal(typeof withoutSpatial.scheduleRender, "function");
    assert.equal(typeof withSpatial.render, "function");
    assert.equal(typeof withSpatial.scheduleRender, "function");
  });
});

test("xor keeps DOM text visible until first render and clears on destroy", async () => {
  const featureModule = await loadModule("/src/features/XOR-rendering/index.js");

  await withFakeDom(async ({ root, window }) => {
    const selectionBox = makeSelectionBox({
      hidden: true
    });
    const xorRendering = featureModule.initXorRendering({
      root,
      editableElements: [],
      selectionBox,
      selectionElement: makeSelectionElement()
    });
    const canvas = xorRendering.getCanvas();

    assert.equal(root.dataset.xorRenderingActive, undefined);
    assert.equal(selectionBox.getElement().dataset.xorSelectionUi, undefined);
    assert.equal(window.getPendingFrameCount(), 1);

    window.runNextFrame();

    assert.equal(root.dataset.xorRenderingActive, "true");
    assert.equal(selectionBox.getElement().dataset.xorSelectionUi, "true");

    xorRendering.destroy();

    assert.equal(root.dataset.xorRenderingActive, undefined);
    assert.equal(selectionBox.getElement().dataset.xorSelectionUi, undefined);
    assert.equal(canvas.parentNode, null);
  });
});

test("xor schedules render after selection change", async () => {
  const featureModule = await loadModule("/src/features/XOR-rendering/index.js");

  await withFakeDom(async ({ root, window }) => {
    const selectionElement = makeSelectionElement();
    const xorRendering = featureModule.initXorRendering({
      root,
      editableElements: [],
      selectionBox: makeSelectionBox({
        hidden: true
      }),
      selectionElement
    });

    window.runNextFrame();
    selectionElement.emitSelection(root);

    assert.equal(window.getPendingFrameCount(), 1);

    xorRendering.destroy();
  });
});

test("main exports one shared spatial instance and feature APIs", async () => {
  await withFakeDom(async ({ document, root }) => {
    root.dataset.editableRoot = "true";

    const mainModule = await loadModule(`/src/main.js?test=${Date.now()}`);
    const overlayElement = document.querySelector("[data-debug-overlay='true']");

    assert.equal(typeof mainModule.spatial.registerItem, "function");
    assert.equal(
      typeof mainModule.editableElementsFeature.getEditableElements,
      "function"
    );
    assert.equal(typeof mainModule.xorRendering.scheduleRender, "function");
    assert.equal(typeof mainModule.fontControls.refresh, "function");
    assert.equal(typeof mainModule.obstacleTextFlow.refresh, "function");
    assert.equal(typeof mainModule.debugOverlay.toggle, "function");
    assert.equal(overlayElement.hidden, true);
    assert.equal(mainModule.debugOverlay.isVisible(), false);

    mainModule.obstacleTextFlow.destroy();
    mainModule.debugOverlay.destroy();
  });
});

async function loadModule(modulePath) {
  return viteServer.ssrLoadModule(modulePath);
}

async function withFakeDom(run) {
  const savedGlobals = saveGlobals();
  const root = new FakeElement("div");

  root.getBoundingClientRect = function getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      width: 320,
      height: 180,
      right: 320,
      bottom: 180
    };
  };

  const document = new FakeDocument(root);
  const window = makeWindow();

  globalThis.document = document;
  globalThis.window = window;
  globalThis.Element = FakeElement;

  try {
    return await run({
      document,
      root,
      window
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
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

function makeWindow() {
  let nextFrameId = 1;
  const frames = [];

  return {
    scrollX: 0,
    scrollY: 0,
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame(callback) {
      frames.push(callback);

      const frameId = nextFrameId;

      nextFrameId += 1;

      return frameId;
    },
    cancelAnimationFrame() {},
    runNextFrame() {
      const callback = frames.shift();

      if (callback) {
        callback(0);
      }
    },
    getPendingFrameCount() {
      return frames.length;
    },
    getComputedStyle(element) {
      return {
        position: element.style.position || "static",
        display: element.classList.contains("hidden") ? "none" : "block",
        color: element.style.color || "rgb(255, 255, 255)",
        getPropertyValue(name) {
          return element.style.getPropertyValue(name);
        }
      };
    }
  };
}

function makeSelectionElement() {
  let listener = function listener() {};

  return {
    getSelectedElement() {
      return null;
    },
    subscribe(nextListener) {
      listener = nextListener;

      return function unsubscribe() {
        listener = function listener() {};
      };
    },
    emitSelection(selectedElement) {
      listener({
        selectedElement
      });
    }
  };
}

function makeSelectionBox(options = {}) {
  const element = new FakeElement("div");

  if (options.hidden) {
    element.classList.add("hidden");
  }

  return {
    getElement() {
      return element;
    },
    update() {},
    hide() {},
    contains() {
      return false;
    }
  };
}

function makeXorRendering() {
  return {
    scheduleRender() {}
  };
}

class FakeDocument {
  constructor(root) {
    this.body = new FakeElement("body");
    this.fonts = null;

    this.body.append(root);
  }

  createElement(tagName) {
    if (String(tagName).toLowerCase() === "canvas") {
      return new FakeCanvas();
    }

    return new FakeElement(tagName);
  }

  querySelector(selector) {
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.body.querySelectorAll(selector);
  }

  addEventListener() {}

  removeEventListener() {}
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName).toUpperCase();
    this.children = [];
    this.dataset = {};
    this.textContent = "";
    this.parentNode = null;
    this.listeners = new Map();
    this.style = makeStyle();
    this.classList = makeClassList();
    this.width = 0;
    this.height = 0;
  }

  append(child) {
    this.children.push(child);
    child.parentNode = this;
  }

  prepend(child) {
    this.children.unshift(child);
    child.parentNode = this;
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

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  removeEventListener(type) {
    this.listeners.delete(type);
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

  contains(target) {
    if (target === this) {
      return true;
    }

    return this.children.some((child) => {
      return child.contains(target);
    });
  }

  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      width: 120,
      height: 40,
      right: 120,
      bottom: 40
    };
  }

  getContext() {
    return null;
  }

  walkChildren(visitor) {
    this.children.forEach((child) => {
      visitor(child);
      child.walkChildren(visitor);
    });
  }
}

class FakeCanvas extends FakeElement {
  constructor() {
    super("canvas");
  }

  getContext() {
    return {
      fillStyle: "",
      createImageData(width, height) {
        return {
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4)
        };
      },
      clearRect() {},
      fillRect() {},
      putImageData() {}
    };
  }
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
  const classes = new Set();

  return {
    add(...nextClasses) {
      nextClasses.forEach((nextClass) => {
        classes.add(nextClass);
      });
    },
    remove(...nextClasses) {
      nextClasses.forEach((nextClass) => {
        classes.delete(nextClass);
      });
    },
    contains(nextClass) {
      return classes.has(nextClass);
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

  return false;
}

function toDatasetKey(attributeName) {
  return attributeName.replace(/-([a-z])/g, (_, char) => {
    return char.toUpperCase();
  });
}
