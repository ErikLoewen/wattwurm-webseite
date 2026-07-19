import assert from "node:assert/strict";
import test from "node:test";

import {
  OVERLAP_DIAGNOSTIC_TYPES,
  initOverlapDiagnostics
} from "./overlapDiagnostics.js";
import {
  initOverlapHookRegistry
} from "./overlapHookRegistry.js";

test("hook registration stores a hook", () => {
  const registry = initOverlapHookRegistry();
  const onEnter = function onEnter() {};

  registry.registerHook({
    id: "hero-character",
    onEnter
  });

  assert.equal(registry.hasHook("hero-character"), true);
  assert.deepEqual(registry.getHook("hero-character"), {
    id: "hero-character",
    onEnter
  });
});

test("hook registration accepts one callback", () => {
  const registry = initOverlapHookRegistry();

  registry.registerHook({
    id: "hero-character",
    onLeave() {}
  });

  assert.equal(typeof registry.getHook("hero-character").onLeave, "function");
});

test("hook registration accepts all callbacks", () => {
  const registry = initOverlapHookRegistry();

  registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {},
    onLeave() {}
  });

  assert.equal(typeof registry.getHook("hero-character").onEnter, "function");
  assert.equal(typeof registry.getHook("hero-character").onUpdate, "function");
  assert.equal(typeof registry.getHook("hero-character").onLeave, "function");
});

test("hook registration with no callbacks fails", () => {
  const registry = initOverlapHookRegistry();

  assert.throws(() => {
    registry.registerHook({
      id: "hero-character"
    });
  }, /at least one callback/);
});

test("invalid callback values fail", () => {
  const registry = initOverlapHookRegistry();

  assert.throws(() => {
    registry.registerHook({
      id: "hero-character",
      onEnter: "not-a-function"
    });
  }, /must be a function/);
});

test("invalid hook IDs fail and are diagnosed", () => {
  const diagnostics = initOverlapDiagnostics();
  const registry = initOverlapHookRegistry({
    diagnostics
  });

  assert.throws(() => {
    registry.registerHook({
      id: "Hero",
      onEnter() {}
    });
  }, /Invalid overlap hook ID/);
  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.INVALID_ID,
      field: "hookId",
      value: "Hero",
      reason: "invalid-syntax"
    }
  ]);
});

test("duplicate hook ID fails and is diagnosed", () => {
  const diagnostics = initOverlapDiagnostics();
  const registry = initOverlapHookRegistry({
    diagnostics
  });

  registry.registerHook({
    id: "hero-character",
    onEnter() {}
  });

  assert.throws(() => {
    registry.registerHook({
      id: "hero-character",
      onLeave() {}
    });
  }, /Duplicate overlap hook ID/);
  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_HOOK_REGISTRATION,
      hookId: "hero-character"
    }
  ]);
});

test("unregister removes a hook", () => {
  const registry = initOverlapHookRegistry();

  registry.registerHook({
    id: "hero-character",
    onEnter() {}
  });

  assert.equal(registry.unregisterHook("hero-character"), true);
  assert.equal(registry.hasHook("hero-character"), false);
  assert.equal(registry.getHook("hero-character"), null);
});

test("returned unregister is idempotent", () => {
  const registry = initOverlapHookRegistry();
  const unregister = registry.registerHook({
    id: "hero-character",
    onEnter() {}
  });

  unregister();
  unregister();

  assert.equal(registry.hasHook("hero-character"), false);
});

test("registry clear removes all hooks", () => {
  const registry = initOverlapHookRegistry();

  registry.registerHook({
    id: "hero-character",
    onEnter() {}
  });
  registry.registerHook({
    id: "hero-caption",
    onLeave() {}
  });

  registry.clear();

  assert.equal(registry.hasHook("hero-character"), false);
  assert.equal(registry.hasHook("hero-caption"), false);
});

test("registry instances do not share state", () => {
  const firstRegistry = initOverlapHookRegistry();
  const secondRegistry = initOverlapHookRegistry();

  firstRegistry.registerHook({
    id: "hero-character",
    onEnter() {}
  });

  assert.equal(firstRegistry.hasHook("hero-character"), true);
  assert.equal(secondRegistry.hasHook("hero-character"), false);
});
