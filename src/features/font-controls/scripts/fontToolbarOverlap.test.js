import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initFontToolbarOverlap } from "./fontToolbarOverlap.js";
import { initFontToolbarSpatial } from "./fontToolbarSpatial.js";

test("rule is registered", () => {
  let registeredRule = null;
  const toolbarOverlap = initFontToolbarOverlap({
    spatial: {
      registerRule(ruleDef) {
        registeredRule = ruleDef;

        return {
          id: ruleDef.id,
          unregister() {}
        };
      },
      subscribe() {
        return function unsubscribe() {};
      }
    },
    toolbar: makeToolbar()
  });

  assert.deepEqual(registeredRule, {
    id: "selection-ui-overlaps-font-toolbar",
    sourceRole: "selection-ui",
    targetRole: "font-toolbar",
    match: "overlap"
  });

  toolbarOverlap.destroy();
});

test("font controls receives relation event and toolbar state updates on enter", () => {
  const spatial = initSpatial();
  const sourceRect = {
    left: 20,
    top: 30,
    width: 60,
    height: 24
  };
  const toolbar = makeToolbar();
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar
  });

  initFontToolbarOverlap({
    spatial,
    toolbar
  });

  spatial.registerItem({
    id: "selection-box",
    roles: ["selection-ui"],
    getRect() {
      return sourceRect;
    }
  });

  toolbarSpatial.scheduleToolbarUpdate();
  spatial.scheduleUpdate({
    ids: ["selection-box"]
  });
  spatial.flush();

  assert.equal(toolbar.dataset.overlapsSelectionUi, "true");
});

test("toolbar state updates on relation-update", () => {
  const spatial = initSpatial();
  const sourceRect = {
    left: 20,
    top: 30,
    width: 60,
    height: 24
  };
  const toolbar = makeToolbar();
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar
  });

  initFontToolbarOverlap({
    spatial,
    toolbar
  });

  spatial.registerItem({
    id: "selection-box",
    roles: ["selection-ui"],
    getRect() {
      return sourceRect;
    }
  });

  toolbarSpatial.scheduleToolbarUpdate();
  spatial.scheduleUpdate({
    ids: ["selection-box"]
  });
  spatial.flush();

  sourceRect.left = 15;
  sourceRect.top = 28;
  spatial.scheduleUpdate({
    ids: ["selection-box"]
  });
  spatial.flush();

  assert.equal(toolbar.dataset.overlapsSelectionUi, "true");
});

test("toolbar state clears on leave", () => {
  const spatial = initSpatial();
  const sourceRect = {
    left: 20,
    top: 30,
    width: 60,
    height: 24
  };
  const toolbar = makeToolbar();
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar
  });

  initFontToolbarOverlap({
    spatial,
    toolbar
  });

  spatial.registerItem({
    id: "selection-box",
    roles: ["selection-ui"],
    getRect() {
      return sourceRect;
    }
  });

  toolbarSpatial.scheduleToolbarUpdate();
  spatial.scheduleUpdate({
    ids: ["selection-box"]
  });
  spatial.flush();

  sourceRect.left = 400;
  sourceRect.top = 400;
  spatial.scheduleUpdate({
    ids: ["selection-box"]
  });
  spatial.flush();

  assert.equal(toolbar.dataset.overlapsSelectionUi, undefined);
});

test("destroy unregisters rule and unsubscribes", () => {
  let unregisterCount = 0;
  let unsubscribeCount = 0;
  const toolbar = makeToolbar();
  const toolbarOverlap = initFontToolbarOverlap({
    spatial: {
      registerRule(ruleDef) {
        return {
          id: ruleDef.id,
          unregister() {
            unregisterCount += 1;
          }
        };
      },
      subscribe() {
        return function unsubscribe() {
          unsubscribeCount += 1;
        };
      }
    },
    toolbar
  });

  toolbar.dataset.overlapsSelectionUi = "true";
  toolbarOverlap.destroy();

  assert.equal(unregisterCount, 1);
  assert.equal(unsubscribeCount, 1);
  assert.equal(toolbar.dataset.overlapsSelectionUi, undefined);
});

function makeToolbar() {
  const classNames = new Set();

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
    }
  };
}
