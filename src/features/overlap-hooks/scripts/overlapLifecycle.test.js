import assert from "node:assert/strict";
import test from "node:test";

import {
  initSpatial
} from "../../../core/spatial/index.js";
import {
  initOverlapHooks
} from "../index.js";

test("refresh source removal fires one source-removed leave", () => {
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
    attributes: {
      "data-overlap-target": "hero-hitbox"
    },
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const root = makeRoot([
    source,
    target
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {},
    onLeave(payload) {
      leaveReasons.push(payload.reason);
    }
  });
  spatial.flush();

  root.children = [target];
  overlapHooks.refresh();
  spatial.flush();

  assert.deepEqual(leaveReasons, ["source-removed"]);
  assert.deepEqual(spatial.listItemIds(), ["overlap-target:hero-hitbox"]);
});

test("refresh target removal fires one target-removed leave", () => {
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
    attributes: {
      "data-overlap-target": "hero-hitbox"
    },
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const root = makeRoot([
    source,
    target
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {},
    onLeave(payload) {
      leaveReasons.push(payload.reason);
    }
  });
  spatial.flush();

  root.children = [source];
  overlapHooks.refresh();
  spatial.flush();

  assert.deepEqual(leaveReasons, ["target-removed"]);
  assert.deepEqual(spatial.listItemIds(), ["overlap-source:hero-text"]);
});

test("refresh removes unknown-hook pairs without callbacks", () => {
  let leaveCount = 0;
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
    attributes: {
      "data-overlap-target": "hero-hitbox"
    },
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const root = makeRoot([
    source,
    target
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  spatial.flush();
  overlapHooks.registerHook({
    id: "hero-hitbox",
    onLeave() {
      leaveCount += 1;
    }
  });

  root.children = [source];
  overlapHooks.refresh();
  spatial.flush();

  assert.equal(leaveCount, 0);
});

test("destroy fires final leave once and suppresses queued updates", () => {
  const leaveReasons = [];
  const scheduledUpdates = [];
  const spatial = initSpatial();
  const originalScheduleUpdate = spatial.scheduleUpdate;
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
  const root = makeRoot([source]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });
  const handle = overlapHooks.registerTarget({
    id: "hero-hitbox",
    element: target
  });

  spatial.scheduleUpdate = (options) => {
    scheduledUpdates.push(options);
    return originalScheduleUpdate(options);
  };
  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {},
    onLeave(payload) {
      leaveReasons.push(payload.reason);
      overlapHooks.scheduleUpdate();
      handle.update();
    }
  });
  spatial.flush();
  scheduledUpdates.length = 0;

  overlapHooks.destroy();
  spatial.flush();

  assert.deepEqual(leaveReasons, ["destroy"]);
  assert.deepEqual(scheduledUpdates, []);
  assert.deepEqual(spatial.listItemIds(), []);
});

test("destroy completes when leave callback throws", () => {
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
    attributes: {
      "data-overlap-target": "hero-hitbox"
    },
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([
      source,
      target
    ])
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {},
    onLeave() {
      throw new Error("leave failed");
    }
  });
  spatial.flush();

  assert.doesNotThrow(() => {
    overlapHooks.destroy();
  });
  assert.deepEqual(spatial.listItemIds(), []);
  assert.deepEqual(overlapHooks.getDiagnostics(), []);
});

test("destroy order prevents Core cleanup duplicate callbacks", () => {
  const calls = [];
  const spatial = makeTrackedSpatial(calls);
  const window = makeTrackedWindow(calls);
  const source = makeElement({
    attributes: {
      "data-overlap-source": "hero-text"
    }
  });
  const target = makeElement({
    attributes: {
      "data-overlap-target": "hero-hitbox"
    }
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([
      source,
      target
    ]),
    window
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {},
    onLeave(payload) {
      calls.push(`leave:${payload.reason}`);
    }
  });
  spatial.emit(makeRelationEvent("relation-enter"));

  overlapHooks.destroy();
  spatial.emit(makeRelationEvent("relation-leave"));

  assert.deepEqual(calls, [
    "leave:destroy",
    "unsubscribe:relations",
    "unsubscribe:refresh",
    "rule:overlap-hooks",
    "item:overlap-source:hero-text",
    "item:overlap-target:hero-hitbox",
    "remove:resize",
    "observer:disconnect"
  ]);
});

test("destroy is idempotent and public methods stay inert", () => {
  const spatial = initSpatial();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      }
    })
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  overlapHooks.destroy();
  overlapHooks.destroy();

  assert.throws(() => {
    overlapHooks.registerHook({
      id: "late-hook",
      onEnter() {}
    });
  }, /destroyed/);
  assert.equal(overlapHooks.unregisterHook("late-hook"), false);
  assert.equal(overlapHooks.scheduleUpdate(), null);
  assert.deepEqual(overlapHooks.refresh(), {
    sources: [],
    targets: [],
    changedItemIds: []
  });
});

test("refresh registers dynamically added items", () => {
  const spatial = initSpatial();
  const root = makeRoot();
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  root.children = [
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
  ];
  overlapHooks.refresh();

  assert.deepEqual(spatial.listItemIds(), [
    "overlap-source:hero-text",
    "overlap-target:hero-hitbox"
  ]);
});

function makeRelationEvent(type) {
  return {
    type,
    ruleId: "overlap-hooks",
    sourceId: "overlap-source:hero-text",
    targetId: "overlap-target:hero-hitbox",
    sourceRect: makeRect(0, 0, 20, 20),
    targetRect: makeRect(5, 5, 20, 20),
    overlapRect: makeRect(5, 5, 10, 10)
  };
}

function makeRect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height
  };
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
    classList: makeClassList(),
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
      return makeRect(left, top, width, height);
    }
  };
}

function makeClassList() {
  const classes = new Set();

  return {
    add(className) {
      classes.add(className);
    },
    remove(className) {
      classes.delete(className);
    },
    contains(className) {
      return classes.has(className);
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
  if (!selector.startsWith("[") || !selector.endsWith("]")) {
    return false;
  }

  return element.hasAttribute(selector.slice(1, -1));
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

function makeTrackedWindow(calls) {
  const observers = [];

  class FakeMutationObserver {
    constructor() {
      observers.push(this);
    }

    observe() {}

    disconnect() {
      calls.push("observer:disconnect");
    }
  }

  return {
    MutationObserver: FakeMutationObserver,
    addEventListener() {},
    removeEventListener(type) {
      calls.push(`remove:${type}`);
    }
  };
}

function makeTrackedSpatial(calls) {
  const items = new Map();
  const listeners = [];

  return {
    registerRule(ruleDef) {
      return {
        id: ruleDef.id,
        unregister() {
          calls.push(`rule:${ruleDef.id}`);
          emitToListeners(makeRelationEvent("relation-leave"));
        }
      };
    },
    registerItem(itemDef) {
      items.set(itemDef.id, itemDef);

      return {
        id: itemDef.id,
        update(patch) {
          items.set(itemDef.id, {
            ...items.get(itemDef.id),
            ...patch
          });
        },
        unregister() {
          calls.push(`item:${itemDef.id}`);
          emitToListeners(makeRelationEvent("relation-leave"));
          items.delete(itemDef.id);
        }
      };
    },
    scheduleUpdate() {
      return 1;
    },
    subscribe(listener) {
      const label = listeners.length === 0 ? "refresh" : "relations";
      const record = {
        label,
        listener,
        active: true
      };

      listeners.push(record);

      return function unsubscribe() {
        if (!record.active) {
          return;
        }

        record.active = false;
        calls.push(`unsubscribe:${label}`);
      };
    },
    getSnapshot(id) {
      return items.get(id) || null;
    },
    emit(event) {
      emitToListeners(event);
    }
  };

  function emitToListeners(event) {
    listeners.forEach((record) => {
      if (record.active) {
        record.listener(event);
      }
    });
  }
}
