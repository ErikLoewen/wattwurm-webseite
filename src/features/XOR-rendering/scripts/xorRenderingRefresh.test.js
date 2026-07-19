import assert from "node:assert/strict";
import test from "node:test";

import { initXorRenderingRefresh } from "./xorRenderingRefresh.js";

test("scroll refresh schedules root update and render", () => {
  const savedGlobals = saveGlobals();
  const listeners = new Map();
  let rootUpdateCalls = 0;
  let renderCalls = 0;

  globalThis.window = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type) {
      listeners.delete(type);
    }
  };
  globalThis.document = {
    fonts: null
  };

  try {
    initXorRenderingRefresh({
      root: {},
      scheduleRootUpdate() {
        rootUpdateCalls += 1;
      },
      scheduleRender() {
        renderCalls += 1;
      }
    });

    listeners.get("scroll")();

    assert.equal(rootUpdateCalls, 1);
    assert.equal(renderCalls, 1);
  } finally {
    restoreGlobals(savedGlobals);
  }
});

function saveGlobals() {
  return {
    document: globalThis.document,
    window: globalThis.window,
    MutationObserver: globalThis.MutationObserver
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("window", savedGlobals.window);
  restoreGlobal("MutationObserver", savedGlobals.MutationObserver);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}
