import assert from "node:assert/strict";
import test from "node:test";

import {
  initSpatial
} from "../../core/spatial/index.js";
import {
  initOverlapHooks
} from "./index.js";

test("init always returns an object", () => {
  const overlapHooks = initOverlapHooks();

  assert.equal(typeof overlapHooks, "object");
  assertPublicApi(overlapHooks);
});

test("missing spatial returns a safe API", () => {
  const overlapHooks = initOverlapHooks({
    root: makeRoot()
  });

  assertPublicApi(overlapHooks);
  assert.deepEqual(overlapHooks.refresh(), {
    sources: [],
    targets: [],
    changedItemIds: []
  });
  assert.equal(overlapHooks.scheduleUpdate(), null);
  assert.throws(() => {
    overlapHooks.registerTarget();
  }, /requires Spatial dependencies/);
  assert.equal(overlapHooks.unregisterTarget("hero-hitbox"), false);
});

test("safe API destroy is idempotent and disables registration", () => {
  const overlapHooks = initOverlapHooks({
    root: makeRoot()
  });

  overlapHooks.destroy();
  overlapHooks.destroy();

  assert.throws(() => {
    overlapHooks.registerHook({
      id: "hero-hook",
      onEnter() {}
    });
  }, /destroyed/);
  assert.equal(overlapHooks.unregisterHook("hero-hook"), false);
});

test("empty root does not crash", () => {
  const spatial = makeSpatialSpy();
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot()
  });

  assert.deepEqual(spatial.getItemIds(), []);
  overlapHooks.destroy();
});

test("one generic rule is registered", () => {
  const spatial = makeSpatialSpy();

  initOverlapHooks({
    spatial,
    root: makeRoot()
  });

  assert.deepEqual(spatial.rules, [
    {
      id: "overlap-hooks",
      sourceRole: "overlap-source",
      targetRole: "overlap-target",
      match: "overlap"
    }
  ]);
});

test("refresh discovers DOM and registers Spatial items", () => {
  const spatial = makeSpatialSpy();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      }
    }),
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox",
        "data-overlap-hook": "hero-character"
      }
    })
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  assert.deepEqual(spatial.getItemIds(), [
    "overlap-source:hero-text",
    "overlap-target:hero-hitbox"
  ]);
  assert.deepEqual(overlapHooks.getDiagnostics(), []);
});

test("refresh preserves unchanged items and unregisters removed items", () => {
  const spatial = makeSpatialSpy();
  const source = makeElement({
    attributes: {
      "data-overlap-source": "hero-text"
    }
  });
  const root = makeRoot([source]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  overlapHooks.refresh();
  root.children = [];
  overlapHooks.refresh();

  assert.equal(spatial.registeredItems.length, 1);
  assert.deepEqual(spatial.unregisteredItems, ["overlap-source:hero-text"]);
});

test("destroy is idempotent", () => {
  const spatial = makeSpatialSpy();
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([
      makeElement({
        attributes: {
          "data-overlap-source": "hero-text"
        }
      })
    ])
  });

  overlapHooks.destroy();
  overlapHooks.destroy();

  assert.deepEqual(spatial.unregisteredRules, ["overlap-hooks"]);
  assert.deepEqual(spatial.unregisteredItems, ["overlap-source:hero-text"]);
});

test("reinitialization after destroy can reuse item and rule IDs", () => {
  const spatial = initSpatial();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      }
    }),
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox"
      }
    })
  ]);
  const firstOverlapHooks = initOverlapHooks({
    spatial,
    root
  });

  firstOverlapHooks.destroy();

  const secondOverlapHooks = initOverlapHooks({
    spatial,
    root
  });

  assert.deepEqual(spatial.listItemIds(), [
    "overlap-source:hero-text",
    "overlap-target:hero-hitbox"
  ]);

  secondOverlapHooks.destroy();
});

test("initial overlap after initialization fires enter once", () => {
  let enterCount = 0;
  const spatial = initSpatial();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      },
      left: 0,
      top: 0,
      width: 20,
      height: 20
    }),
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox"
      },
      left: 10,
      top: 10,
      width: 20,
      height: 20
    })
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {
      enterCount += 1;
    }
  });

  spatial.flush();
  spatial.flush();

  assert.equal(enterCount, 1);
  overlapHooks.destroy();
});

function assertPublicApi(api) {
  [
    "registerHook",
    "unregisterHook",
    "registerTarget",
    "unregisterTarget",
    "refresh",
    "scheduleUpdate",
    "getDiagnostics",
    "getDebugSnapshot",
    "destroy"
  ].forEach((methodName) => {
    assert.equal(typeof api[methodName], "function");
  });
}

function makeRoot(children = []) {
  return makeElement({
    children
  });
}

function makeElement({
  attributes = {},
  children = [],
  left = 1,
  top = 2,
  width = 3,
  height = 4
} = {}) {
  return {
    attributes,
    children,
    dataset: getDataset(attributes),
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attributes, name);
    },
    getAttribute(name) {
      return this.hasAttribute(name) ? attributes[name] : null;
    },
    matches(selector) {
      return matchesSelector(this, selector);
    },
    querySelectorAll(selector) {
      return getDescendants(this).filter((element) => {
        return element.matches(selector);
      });
    },
    getBoundingClientRect() {
      return {
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
      };
    }
  };
}

function getDescendants(element) {
  return element.children.flatMap((child) => {
    return [
      child,
      ...getDescendants(child)
    ];
  });
}

function matchesSelector(element, selector) {
  const attributeName = selector.slice(1, -1);

  return element.hasAttribute(attributeName);
}

function getDataset(attributes) {
  const dataset = {};

  Object.entries(attributes).forEach(([name, value]) => {
    if (!name.startsWith("data-")) {
      return;
    }

    const key = name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
      return letter.toUpperCase();
    });

    dataset[key] = value;
  });

  return dataset;
}

function makeSpatialSpy() {
  const items = new Map();
  const rules = [];
  const registeredItems = [];
  const scheduledUpdates = [];
  const unregisteredItems = [];
  const unregisteredRules = [];
  const listeners = new Set();

  return {
    items,
    rules,
    registeredItems,
    scheduledUpdates,
    unregisteredItems,
    unregisteredRules,
    registerRule(ruleDef) {
      rules.push(ruleDef);

      return {
        id: ruleDef.id,
        unregister() {
          unregisteredRules.push(ruleDef.id);
        }
      };
    },
    registerItem(itemDef) {
      items.set(itemDef.id, itemDef);
      registeredItems.push(itemDef);

      return {
        id: itemDef.id,
        update(patch) {
          items.set(itemDef.id, {
            ...items.get(itemDef.id),
            ...patch
          });
        },
        unregister() {
          items.delete(itemDef.id);
          unregisteredItems.push(itemDef.id);
        }
      };
    },
    scheduleUpdate(options) {
      scheduledUpdates.push(options);
      return scheduledUpdates.length;
    },
    subscribe(listener) {
      listeners.add(listener);

      return function unsubscribe() {
        listeners.delete(listener);
      };
    },
    getSnapshot(id) {
      return items.get(id) || null;
    },
    getItemIds() {
      return [...items.keys()];
    }
  };
}
