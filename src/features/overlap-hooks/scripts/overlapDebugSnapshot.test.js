import assert from "node:assert/strict";
import test from "node:test";

import {
  initSpatial
} from "../../../core/spatial/index.js";
import {
  initOverlapHooks
} from "../index.js";

test("debug snapshot represents sources, hitbox targets, and active pairs", () => {
  const context = makeOverlapDebugContext();

  context.overlapHooks.registerHook({
    id: "hero-character",
    onEnter() {}
  });
  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    hookId: "hero-character",
    element: context.target
  });

  context.spatial.flush();

  const snapshot = context.overlapHooks.getDebugSnapshot();

  assert.deepEqual(snapshot.sources, [{
    id: "hero-text",
    itemId: "overlap-source:hero-text",
    rect: makeSourceRect(),
    enabled: true,
    hasRect: true,
    origin: "dom"
  }]);
  assert.equal(snapshot.targets[0].id, "hero-hitbox");
  assert.equal(snapshot.targets[0].hookId, "hero-character");
  assert.equal(snapshot.targets[0].origin, "manual");
  assert.equal(snapshot.targets[0].isHitbox, true);
  assert.deepEqual(snapshot.targets[0].rect, makeTargetRect());
  assert.equal(snapshot.pairs.length, 1);
  assert.equal(snapshot.pairs[0].key, "overlap-source:hero-text::overlap-target:hero-hitbox");
  assert.equal(snapshot.pairs[0].handled, true);
  assert.equal(snapshot.pairs[0].unknownHook, false);
  assert.equal(snapshot.pairs[0].lastPhase, "enter");
  assert.equal(snapshot.pairs[0].overlapRatio, 0.5);
  assert.deepEqual(snapshot.hookIds, ["hero-character"]);

  context.destroy();
});

test("debug snapshot is cloned", () => {
  const context = makeOverlapDebugContext();

  context.overlapHooks.registerHook({
    id: "hero-character",
    onEnter() {}
  });
  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    hookId: "hero-character",
    element: context.target
  });
  context.spatial.flush();

  const firstSnapshot = context.overlapHooks.getDebugSnapshot();

  firstSnapshot.sources[0].rect.left = 999;
  firstSnapshot.targets[0].rect.left = 999;
  firstSnapshot.pairs[0].sourceRect.left = 999;
  firstSnapshot.hookIds.push("mutated-hook");
  firstSnapshot.diagnostics.count = 99;

  const secondSnapshot = context.overlapHooks.getDebugSnapshot();

  assert.equal(secondSnapshot.sources[0].rect.left, 0);
  assert.equal(secondSnapshot.targets[0].rect.left, 10);
  assert.equal(secondSnapshot.pairs[0].sourceRect.left, 0);
  assert.deepEqual(secondSnapshot.hookIds, ["hero-character"]);
  assert.equal(secondSnapshot.diagnostics.count, 0);

  context.destroy();
});

test("debug snapshot represents unknown hooks and diagnostic counters", () => {
  const context = makeOverlapDebugContext();

  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    hookId: "missing-hook",
    element: context.target
  });
  context.spatial.flush();

  const snapshot = context.overlapHooks.getDebugSnapshot();

  assert.equal(snapshot.pairs[0].handled, false);
  assert.equal(snapshot.pairs[0].unknownHook, true);
  assert.equal(snapshot.pairs[0].hookId, "missing-hook");
  assert.equal(snapshot.diagnostics.count, 1);
  assert.equal(snapshot.diagnostics.unknownHookCount, 1);
  assert.equal(snapshot.diagnostics.callbackErrorCount, 0);

  context.destroy();
});

test("debug snapshot counts callback errors without exposing callbacks", () => {
  const context = makeOverlapDebugContext();

  context.overlapHooks.registerHook({
    id: "hero-character",
    onEnter() {
      throw new Error("enter exploded");
    }
  });
  context.overlapHooks.registerTarget({
    id: "hero-hitbox",
    hookId: "hero-character",
    element: context.target
  });
  context.spatial.flush();

  const snapshot = context.overlapHooks.getDebugSnapshot();

  assert.equal(snapshot.diagnostics.callbackErrorCount, 1);
  assert.deepEqual(snapshot.recentCallbackErrors, [{
    hookId: "hero-character",
    phase: "enter",
    sourceId: "hero-text",
    targetId: "hero-hitbox",
    errorMessage: "enter exploded"
  }]);
  assert.equal(Object.hasOwn(snapshot, "hooks"), false);
  assert.equal(Object.hasOwn(snapshot, "onEnter"), false);

  context.destroy();
});

test("safe debug snapshot is empty after missing dependencies and destroy", () => {
  const overlapHooks = initOverlapHooks();

  assert.deepEqual(overlapHooks.getDebugSnapshot(), {
    sources: [],
    targets: [],
    pairs: [],
    hookIds: [],
    diagnostics: {
      count: 0,
      invalidIdCount: 0,
      duplicateSourceIdCount: 0,
      duplicateTargetIdCount: 0,
      unknownHookCount: 0,
      duplicateHookRegistrationCount: 0,
      callbackErrorCount: 0
    },
    recentCallbackErrors: []
  });

  overlapHooks.destroy();

  assert.deepEqual(overlapHooks.getDebugSnapshot().pairs, []);
});

function makeOverlapDebugContext() {
  const spatial = initSpatial();
  const source = makeElement({
    attributes: {
      "data-overlap-source": "hero-text"
    },
    rect: makeSourceRect()
  });
  const target = makeElement({
    rect: makeTargetRect()
  });
  const root = makeRoot([
    source
  ]);
  const overlapHooks = initOverlapHooks({
    spatial,
    root
  });

  return {
    spatial,
    overlapHooks,
    source,
    target,
    destroy() {
      overlapHooks.destroy();
      spatial.destroy();
    }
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
  rect = {
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    right: 10,
    bottom: 10
  }
} = {}) {
  const element = {
    attributes,
    children,
    dataset: toDataset(attributes),
    classList: makeClassList(),
    getAttribute(name) {
      return attributes[name] ?? null;
    },
    hasAttribute(name) {
      return Object.hasOwn(attributes, name);
    },
    matches(selector) {
      return matchesSelector(this, selector);
    },
    querySelectorAll(selector) {
      return collectMatchingChildren(this, selector);
    },
    getBoundingClientRect() {
      return rect;
    }
  };

  return element;
}

function collectMatchingChildren(root, selector) {
  const matches = [];

  root.children.forEach((child) => {
    if (matchesSelector(child, selector)) {
      matches.push(child);
    }

    matches.push(...collectMatchingChildren(child, selector));
  });

  return matches;
}

function matchesSelector(element, selector) {
  const attributeName = selector.match(/^\[([^\]]+)\]$/)?.[1];

  return Boolean(attributeName && element.hasAttribute(attributeName));
}

function toDataset(attributes) {
  return Object.fromEntries(
    Object.entries(attributes).map(([name, value]) => {
      return [
        name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
          return letter.toUpperCase();
        }),
        value
      ];
    })
  );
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

function makeSourceRect() {
  return {
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width: 20,
    height: 20,
    right: 20,
    bottom: 20
  };
}

function makeTargetRect() {
  return {
    x: 10,
    y: 0,
    left: 10,
    top: 0,
    width: 20,
    height: 20,
    right: 30,
    bottom: 20
  };
}
