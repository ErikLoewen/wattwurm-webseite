import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initFontToolbarSpatial } from "./fontToolbarSpatial.js";

test("toolbar registers with font-toolbar role", () => {
  const spatial = initSpatial();

  initFontToolbarSpatial({
    spatial,
    toolbar: makeToolbar()
  });

  assert.deepEqual(spatial.listItemIds({
    role: "font-toolbar"
  }), [
    "font-toolbar"
  ]);
});

test("toolbar xor text items register with xor-text role", () => {
  const spatial = initSpatial();

  initFontToolbarSpatial({
    spatial,
    toolbar: makeToolbar()
  });

  assert.deepEqual(spatial.listItemIds({
    role: "xor-text"
  }), [
    "font-toolbar:label",
    "font-toolbar:name",
    "font-toolbar:previous",
    "font-toolbar:next"
  ]);
});

test("toolbar update schedules spatial update", () => {
  const spatial = initSpatial();
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar: makeToolbar()
  });

  toolbarSpatial.scheduleToolbarUpdate();

  const event = spatial.flush();

  assert.deepEqual(event?.ids, [
    "font-toolbar",
    "font-toolbar:label",
    "font-toolbar:name",
    "font-toolbar:previous",
    "font-toolbar:next"
  ]);
  assert.deepEqual(spatial.getRect("font-toolbar"), {
    x: 12,
    y: 24,
    left: 12,
    top: 24,
    width: 120,
    height: 32,
    right: 132,
    bottom: 56
  });
  assert.deepEqual(spatial.getRect("font-toolbar:name"), {
    x: 12,
    y: 24,
    left: 12,
    top: 24,
    width: 120,
    height: 32,
    right: 132,
    bottom: 56
  });
});

test("hidden toolbar does not keep an active rect", () => {
  const spatial = initSpatial();

  initFontToolbarSpatial({
    spatial,
    toolbar: makeToolbar({
      hidden: true
    })
  });

  assert.equal(spatial.getSnapshot("font-toolbar").enabled, false);
  assert.equal(spatial.getRect("font-toolbar"), null);
  assert.equal(spatial.getSnapshot("font-toolbar:name").enabled, false);
  assert.equal(spatial.getRect("font-toolbar:name"), null);
});

test("selected text update schedules editable item when id is available", () => {
  const spatial = initSpatial();
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar: makeToolbar()
  });

  spatial.registerItem({
    id: "editable:7",
    roles: ["editable-element", "xor-text"],
    element: makeEditableElement({
      spatialLocalId: "7"
    })
  });

  toolbarSpatial.scheduleSelectedTextUpdate(makeEditableElement({
    spatialLocalId: "7"
  }));

  const event = spatial.flush();

  assert.deepEqual(event?.ids, [
    "editable:7"
  ]);
});

test("destroy unregisters toolbar item", () => {
  const spatial = initSpatial();
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar: makeToolbar()
  });

  toolbarSpatial.destroy();

  assert.equal(spatial.getSnapshot("font-toolbar"), null);
  assert.equal(spatial.getSnapshot("font-toolbar:label"), null);
  assert.equal(spatial.getSnapshot("font-toolbar:name"), null);
  assert.equal(spatial.getSnapshot("font-toolbar:previous"), null);
  assert.equal(spatial.getSnapshot("font-toolbar:next"), null);
});

function makeToolbar({
  hidden = false
} = {}) {
  const classNames = new Set(hidden ? ["hidden"] : []);
  const xorTextElements = [
    makeToolbarTextElement(),
    makeToolbarTextElement(),
    makeToolbarTextElement(),
    makeToolbarTextElement()
  ];

  return {
    dataset: {},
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
    getBoundingClientRect() {
      return {
        left: 12,
        top: 24,
        width: 120,
        height: 32,
        right: 132,
        bottom: 56
      };
    },
    querySelectorAll(selector) {
      if (selector !== "[data-xor-text='true']") {
        return [];
      }

      return xorTextElements;
    }
  };
}

function makeToolbarTextElement() {
  return {
    dataset: {
      xorText: "true"
    },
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
  };
}

function makeEditableElement({
  spatialLocalId = ""
} = {}) {
  return {
    dataset: {
      editableKind: "text",
      spatialLocalId
    },
    classList: {
      add() {},
      remove() {},
      contains() {
        return false;
      }
    },
    getBoundingClientRect() {
      return {
        left: 0,
        top: 0,
        width: 40,
        height: 20,
        right: 40,
        bottom: 20
      };
    }
  };
}
