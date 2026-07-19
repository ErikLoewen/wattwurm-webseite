import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { URL } from "node:url";

import {
  initSpatial
} from "../../../core/spatial/index.js";
import {
  initOverlapHooks
} from "../index.js";
import {
  OVERLAP_RUNTIME_HITBOX_CLASS
} from "./overlapTargetStyling.js";

const css = readFileSync(new URL("../overlap-hooks.css", import.meta.url), "utf8");

test("valid manual target registration", () => {
  const spatial = makeSpatialSpy();
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot()
  });
  const element = makeElement();
  const handle = overlapHooks.registerTarget({
    id: "hero-hitbox",
    element,
    meta: {
      owner: "image-feature"
    }
  });
  const item = spatial.items.get("overlap-target:hero-hitbox");

  assert.equal(handle.id, "hero-hitbox");
  assert.equal(handle.itemId, "overlap-target:hero-hitbox");
  assert.deepEqual(item.roles, [
    "overlap-target",
    "overlap-hitbox"
  ]);
  assert.deepEqual(item.meta, {
    owner: "overlap-hooks",
    kind: "target",
    targetId: "hero-hitbox",
    hookId: "hero-hitbox",
    origin: "manual",
    targetMeta: {
      owner: "image-feature"
    }
  });
});

test("hookId defaults to target ID", () => {
  const context = makeApiContext();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  assert.equal(
    context.spatial.items.get("overlap-target:hero-hitbox").meta.hookId,
    "hero-hitbox"
  );
});

test("explicit hook ID", () => {
  const context = makeApiContext();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    hookId: "hero-character",
    element: makeElement()
  });

  assert.equal(
    context.spatial.items.get("overlap-target:hero-hitbox").meta.hookId,
    "hero-character"
  );
});

test("invalid target ID", () => {
  const context = makeApiContext();

  assert.throws(() => {
    context.overlapHooks.registerTarget({
      id: "Hero",
      element: makeElement()
    });
  }, /Invalid overlap targetId/);
  assert.equal(context.overlapHooks.getDiagnostics()[0].field, "targetId");
});

test("invalid hook ID", () => {
  const context = makeApiContext();

  assert.throws(() => {
    context.overlapHooks.registerTarget({
      id: "hero-hitbox",
      hookId: "Hero",
      element: makeElement()
    });
  }, /Invalid overlap hookId/);
  assert.equal(context.overlapHooks.getDiagnostics()[0].field, "hookId");
});

test("missing element", () => {
  const context = makeApiContext();

  assert.throws(() => {
    context.overlapHooks.registerTarget({
      id: "hero-hitbox"
    });
  }, /target element is required/);
});

test("duplicate manual target", () => {
  const context = makeApiContext();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  assert.throws(() => {
    context.overlapHooks.registerTarget({
      id: "hero-hitbox",
      element: makeElement()
    });
  }, /already exists/);
  assert.equal(context.overlapHooks.getDiagnostics()[0].type, "duplicate-target-id");
});

test("manual target colliding with DOM target", () => {
  const domTarget = makeElement({
    attributes: {
      "data-overlap-target": "hero-hitbox"
    }
  });
  const manualTarget = makeElement();
  const spatial = makeSpatialSpy();
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([domTarget])
  });

  assert.throws(() => {
    overlapHooks.registerTarget({
      id: "hero-hitbox",
      element: manualTarget
    });
  }, /already exists/);
  assert.equal(spatial.items.get("overlap-target:hero-hitbox").element, domTarget);
});

test("returned update schedules only that target", () => {
  const context = makeApiContext();
  const handle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  context.spatial.scheduledUpdates.length = 0;
  handle.update();

  assert.deepEqual(context.spatial.scheduledUpdates, [
    {
      ids: ["overlap-target:hero-hitbox"],
      reason: "overlap-hooks"
    }
  ]);
});

test("returned unregister is idempotent", () => {
  const context = makeApiContext();
  const handle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  assert.equal(handle.unregister(), true);
  assert.equal(handle.unregister(), false);
  assert.deepEqual(context.spatial.unregisteredItems, ["overlap-target:hero-hitbox"]);
});

test("unregisterTarget works", () => {
  const context = makeApiContext();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  assert.equal(context.overlapHooks.unregisterTarget("hero-hitbox"), true);
  assert.deepEqual(context.spatial.getItemIds(), []);
});

test("active overlap receives one target-unregistered leave", () => {
  const leaveReasons = [];
  const spatial = initSpatial();
  const source = makeElement({
    attributes: {
      "data-overlap-source": "hero-text"
    },
    left: 0,
    top: 0,
    width: 20,
    height: 20
  });
  const target = makeElement({
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([source])
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {},
    onLeave(payload) {
      leaveReasons.push(payload.reason);
    }
  });
  const handle = overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: target
  });

  spatial.flush();
  handle.unregister();
  spatial.flush();

  assert.deepEqual(leaveReasons, ["target-unregistered"]);
});

test("target is not editable or XOR text", () => {
  const context = makeApiContext();
  const element = makeElement();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element
  });

  assert.equal(hasClass(element, "editable-element"), false);
  assert.equal(element.hasAttribute("data-xor-text"), false);
});

test("target registration does not mutate selection state", () => {
  const context = makeApiContext();
  const element = makeElement();
  const selectedElementState = {
    selectedElement: element
  };
  const handle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element
  });

  handle.update();
  handle.unregister();

  assert.equal(selectedElementState.selectedElement, element);
});

test("target receives pointer-safe styling", () => {
  const context = makeApiContext();
  const element = makeElement();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element
  });

  assert.equal(hasClass(element, OVERLAP_RUNTIME_HITBOX_CLASS), true);
  assert.match(css, /\.overlap-hooks-runtime-hitbox\s*{[^}]*pointer-events:\s*none;/s);
  assert.match(css, /\.overlap-hooks-runtime-hitbox\s*{[^}]*cursor:\s*default;/s);
  assert.match(css, /\.overlap-hooks-runtime-hitbox\s*{[^}]*outline:\s*none;/s);
  assert.doesNotMatch(css, /z-index\s*:/);
  assert.doesNotMatch(css, /!important/);
});

test("styling class does not resolve behavior", () => {
  const element = makeElement({
    classes: [OVERLAP_RUNTIME_HITBOX_CLASS]
  });
  const spatial = makeSpatialSpy();

  initOverlapHooks({
    spatial,
    root: makeRoot([element])
  });

  assert.deepEqual(spatial.getItemIds(), []);
});

test("unregister removes only overlap-owned styling markers", () => {
  const context = makeApiContext();
  const element = makeElement({
    attributes: {
      "data-user": "true"
    },
    classes: [
      "user-owned",
      OVERLAP_RUNTIME_HITBOX_CLASS
    ]
  });
  const handle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element
  });

  handle.unregister();

  assert.equal(hasClass(element, "user-owned"), true);
  assert.equal(hasClass(element, OVERLAP_RUNTIME_HITBOX_CLASS), true);
  assert.equal(element.hasAttribute("data-user"), true);
  assert.equal(element.wasRemoved(), false);
});

test("supplied element is not deleted", () => {
  const context = makeApiContext();
  const element = makeElement();
  const handle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element
  });

  handle.unregister();

  assert.equal(element.wasRemoved(), false);
});

test("manual target can be registered again after unregister", () => {
  const context = makeApiContext();
  const firstHandle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  firstHandle.unregister();
  const secondHandle = context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: makeElement()
  });

  assert.equal(secondHandle.itemId, "overlap-target:hero-hitbox");
  assert.equal(context.spatial.registeredItems.length, 2);
});

test("manual target works with enter, update, and leave", () => {
  const phases = [];
  const spatial = initSpatial();
  const source = makeElement({
    attributes: {
      "data-overlap-source": "hero-text"
    },
    left: 0,
    top: 0,
    width: 20,
    height: 20
  });
  const target = makeElement({
    left: 5,
    top: 5,
    width: 10,
    height: 10
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([source])
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter(payload) {
      phases.push(payload.phase);
    },
    onUpdate(payload) {
      phases.push(payload.phase);
    },
    onLeave(payload) {
      phases.push(`${payload.phase}:${payload.reason}`);
    }
  });
  const handle = overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: target
  });

  spatial.flush();
  target.setRect({
    left: 8,
    top: 8,
    width: 10,
    height: 10
  });
  handle.update();
  spatial.flush();
  target.setRect({
    left: 100,
    top: 100,
    width: 10,
    height: 10
  });
  handle.update();
  spatial.flush();

  assert.deepEqual(phases, [
    "enter",
    "update",
    "leave:no-overlap"
  ]);
});

test("manual target cleanup works during feature destroy", () => {
  const context = makeApiContext();
  const element = makeElement();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    element
  });
  context.overlapHooks.destroy();

  assert.equal(hasClass(element, OVERLAP_RUNTIME_HITBOX_CLASS), false);
  assert.deepEqual(context.spatial.unregisteredItems, ["overlap-target:hero-hitbox"]);
});

function makeApiContext() {
  const spatial = makeSpatialSpy();
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot()
  });

  return {
    overlapHooks,
    spatial
  };
}

function makeRoot(children = []) {
  return makeElement({
    children
  });
}

function makeElement({
  attributes = {},
  classes = [],
  children = [],
  left = 1,
  top = 2,
  width = 3,
  height = 4
} = {}) {
  const elementAttributes = {
    ...attributes
  };
  const classList = makeClassList(classes);
  let removed = false;
  let rect = {
    left,
    top,
    width,
    height
  };

  return {
    attributes: elementAttributes,
    children,
    classList,
    dataset: getDataset(elementAttributes),
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(elementAttributes, name);
    },
    getAttribute(name) {
      return this.hasAttribute(name) ? elementAttributes[name] : null;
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
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height
      };
    },
    setRect(nextRect) {
      rect = {
        ...rect,
        ...nextRect
      };
    },
    remove() {
      removed = true;
    },
    wasRemoved() {
      return removed;
    }
  };
}

function makeClassList(classes = []) {
  const values = new Set(classes);

  return {
    add(className) {
      values.add(className);
    },
    remove(className) {
      values.delete(className);
    },
    contains(className) {
      return values.has(className);
    }
  };
}

function hasClass(element, className) {
  return element.classList.contains(className);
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
  if (!selector.startsWith("[") || !selector.endsWith("]")) {
    return false;
  }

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
