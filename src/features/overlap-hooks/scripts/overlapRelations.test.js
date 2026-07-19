import assert from "node:assert/strict";
import test from "node:test";

import {
  initOverlapDiagnostics
} from "./overlapDiagnostics.js";
import {
  initOverlapHookRegistry
} from "./overlapHookRegistry.js";
import {
  initOverlapRelations
} from "./overlapRelations.js";

test("outside to inside fires enter once", () => {
  const calls = [];
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      calls.push(payload);
    }
  });

  context.emitRelation("relation-enter");

  assert.equal(calls.length, 1);
  assert.equal(calls[0].phase, "enter");
});

test("repeated relation events do not duplicate enter or dispatch update", () => {
  let enterCount = 0;
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      enterCount += 1;
    },
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-enter");
  context.emitRelation("relation-update");

  assert.equal(enterCount, 1);
  assert.equal(updateCount, 0);
});

test("onUpdate is optional", () => {
  let leaveCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onLeave() {
      leaveCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    sourceRect: makeChangedSourceRect()
  });
  context.emitRelation("relation-leave");

  assert.equal(leaveCount, 1);
});

test("update fires after enter when sourceRect changes", () => {
  const phases = [];
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      phases.push(payload.phase);
    },
    onUpdate(payload) {
      phases.push(payload.phase);
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    sourceRect: makeChangedSourceRect()
  });

  assert.deepEqual(phases, [
    "enter",
    "update"
  ]);
});

test("update fires when targetRect changes", () => {
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    targetRect: makeChangedTargetRect()
  });

  assert.equal(updateCount, 1);
});

test("update fires when overlapRect changes", () => {
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    overlapRect: makeChangedOverlapRect()
  });

  assert.equal(updateCount, 1);
});

test("update does not fire when geometry is equal", () => {
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update");

  assert.equal(updateCount, 0);
});

test("update does not fire before enter", () => {
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-update", {
    sourceRect: makeChangedSourceRect()
  });

  assert.equal(updateCount, 0);
});

test("update does not fire after leave", () => {
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-leave");
  context.emitRelation("relation-update", {
    sourceRect: makeChangedSourceRect()
  });

  assert.equal(updateCount, 0);
});

test("update does not fire for unknown hook", () => {
  let updateCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "other-hook",
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    sourceRect: makeChangedSourceRect()
  });

  assert.equal(updateCount, 0);
});

test("repeated equal geometry does not repeat update", () => {
  let updateCount = 0;
  const context = makeRelationContext();
  const changedSourceRect = makeChangedSourceRect();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {
      updateCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    sourceRect: changedSourceRect
  });
  context.emitRelation("relation-update", {
    sourceRect: changedSourceRect
  });

  assert.equal(updateCount, 1);
});

test("updated payload contains current geometry", () => {
  let payload = null;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate(nextPayload) {
      payload = nextPayload;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    targetRect: makeChangedTargetRect(),
    overlapRect: makeChangedOverlapRect()
  });

  assert.deepEqual(payload, {
    phase: "update",
    hookId: "hero-character",
    sourceId: "hero-text",
    targetId: "hero-hitbox",
    sourceItemId: "overlap-source:hero-text",
    targetItemId: "overlap-target:hero-hitbox",
    sourceElement: context.sourceElement,
    targetElement: context.targetElement,
    sourceRect: makeSourceRect(),
    targetRect: makeChangedTargetRect(),
    overlapRect: makeChangedOverlapRect(),
    overlapRatio: 0.5,
    reason: "geometry"
  });
});

test("updated payload rects are cloned", () => {
  let payload = null;
  const context = makeRelationContext();
  const updateEvent = makeRelationEvent("relation-update", {
    sourceRect: makeChangedSourceRect()
  });

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate(nextPayload) {
      payload = nextPayload;
    }
  });

  context.emitRelation("relation-enter");
  context.spatial.emit(updateEvent);
  payload.sourceRect.left = 999;
  payload.targetRect.left = 999;
  payload.overlapRect.left = 999;

  assert.equal(updateEvent.sourceRect.left, 1);
  assert.equal(updateEvent.targetRect.left, 10);
  assert.equal(updateEvent.overlapRect.left, 10);
});

test("throwing onUpdate is diagnosed and does not prevent later leave", () => {
  let updateCount = 0;
  let leaveCount = 0;
  const context = makeRelationContext();
  const changedSourceRect = makeChangedSourceRect();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate() {
      updateCount += 1;
      throw new Error("update failed");
    },
    onLeave() {
      leaveCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-update", {
    sourceRect: changedSourceRect
  });
  context.emitRelation("relation-update", {
    sourceRect: changedSourceRect
  });
  context.emitRelation("relation-leave");

  assert.equal(updateCount, 1);
  assert.equal(leaveCount, 1);
  assert.deepEqual(context.diagnostics.getSnapshot(), [
    {
      type: "callback-error",
      hookId: "hero-character",
      phase: "update",
      sourceId: "hero-text",
      targetId: "hero-hitbox",
      errorMessage: "update failed"
    }
  ]);
});

test("several active pairs keep independent geometry snapshots", () => {
  const updates = [];
  const context = makeRelationContext({
    targets: [
      ["overlap-target:first-hitbox", "first-hitbox"],
      ["overlap-target:second-hitbox", "second-hitbox"]
    ]
  });

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {},
    onUpdate(payload) {
      updates.push(payload.targetId);
    }
  });

  context.emitRelation("relation-enter", {
    targetItemId: "overlap-target:first-hitbox"
  });
  context.emitRelation("relation-enter", {
    targetItemId: "overlap-target:second-hitbox"
  });
  context.emitRelation("relation-update", {
    targetItemId: "overlap-target:first-hitbox",
    sourceRect: makeChangedSourceRect()
  });
  context.emitRelation("relation-update", {
    targetItemId: "overlap-target:second-hitbox"
  });
  context.emitRelation("relation-update", {
    targetItemId: "overlap-target:second-hitbox",
    overlapRect: makeChangedOverlapRect()
  });

  assert.deepEqual(updates, [
    "first-hitbox",
    "second-hitbox"
  ]);
});

test("unknown hook records diagnostic and dispatches no callback", () => {
  const context = makeRelationContext();

  context.emitRelation("relation-enter");
  context.emitRelation("relation-enter");

  assert.deepEqual(context.diagnostics.getSnapshot(), [
    {
      type: "unknown-hook-id",
      hookId: "hero-character",
      sourceId: "hero-text",
      targetId: "hero-hitbox"
    }
  ]);
});

test("late hook registration does not replay enter until leave and re-enter", () => {
  let enterCount = 0;
  const context = makeRelationContext();

  context.emitRelation("relation-enter");
  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      enterCount += 1;
    }
  });
  context.emitRelation("relation-update");
  context.emitRelation("relation-leave");
  context.emitRelation("relation-enter");

  assert.equal(enterCount, 1);
});

test("active pair keeps its enter hook until leave and re-enter", () => {
  const calls = [];
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      calls.push(`old:${payload.phase}:${payload.hookId}`);
    },
    onUpdate(payload) {
      calls.push(`old:${payload.phase}:${payload.hookId}`);
    },
    onLeave(payload) {
      calls.push(`old:${payload.phase}:${payload.hookId}`);
    }
  });
  context.registry.registerHook({
    id: "other-hook",
    onEnter(payload) {
      calls.push(`new:${payload.phase}:${payload.hookId}`);
    }
  });

  context.emitRelation("relation-enter");
  context.spatial.getSnapshot("overlap-target:hero-hitbox").meta.hookId = "other-hook";
  context.emitRelation("relation-update", {
    sourceRect: makeChangedSourceRect()
  });
  context.emitRelation("relation-leave");
  context.emitRelation("relation-enter");

  assert.deepEqual(calls, [
    "old:enter:hero-character",
    "old:update:hero-character",
    "old:leave:hero-character",
    "new:enter:other-hook"
  ]);
});

test("normal leave fires once", () => {
  const phases = [];
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      phases.push(payload.phase);
    },
    onLeave(payload) {
      phases.push(`${payload.phase}:${payload.reason}`);
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-leave");
  context.emitRelation("relation-leave");

  assert.deepEqual(phases, [
    "enter",
    "leave:no-overlap"
  ]);
});

test("unhandled pair leaves without callback", () => {
  let leaveCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "other-hook",
    onLeave() {
      leaveCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-leave");

  assert.equal(leaveCount, 0);
});

test("hook unregister produces leave once and removes pair state", () => {
  const phases = [];
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      phases.push(payload.phase);
    },
    onLeave(payload) {
      phases.push(`${payload.phase}:${payload.reason}`);
    }
  });

  context.emitRelation("relation-enter");
  context.relations.unregisterHook("hero-character");
  context.emitRelation("relation-leave");
  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      phases.push(payload.phase);
    }
  });
  context.emitRelation("relation-update");
  context.emitRelation("relation-leave");
  context.emitRelation("relation-enter");

  assert.deepEqual(phases, [
    "enter",
    "leave:hook-unregistered",
    "enter"
  ]);
});

test("source unregister produces leave once", () => {
  const phases = [];
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      phases.push(payload.phase);
    },
    onLeave(payload) {
      phases.push(`${payload.phase}:${payload.reason}`);
    }
  });

  context.emitRelation("relation-enter");
  context.relations.unregisterSource("hero-text");
  context.emitRelation("relation-leave");

  assert.deepEqual(phases, [
    "enter",
    "leave:source-unregistered"
  ]);
});

test("several sources overlapping one target are independent", () => {
  const enteredSources = [];
  const context = makeRelationContext({
    sources: [
      ["overlap-source:first-text", "first-text"],
      ["overlap-source:second-text", "second-text"]
    ]
  });

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      enteredSources.push(payload.sourceId);
    }
  });

  context.emitRelation("relation-enter", {
    sourceItemId: "overlap-source:first-text"
  });
  context.emitRelation("relation-enter", {
    sourceItemId: "overlap-source:second-text"
  });
  context.relations.unregisterSource("first-text");
  context.emitRelation("relation-enter", {
    sourceItemId: "overlap-source:first-text"
  });

  assert.deepEqual(enteredSources, [
    "first-text",
    "second-text",
    "first-text"
  ]);
});

test("self-pair is ignored", () => {
  let enterCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      enterCount += 1;
    }
  });
  context.emitRelation("relation-enter", {
    sourceItemId: "overlap-source:hero-text",
    targetItemId: "overlap-source:hero-text"
  });

  assert.equal(enterCount, 0);
});

test("unrelated rule events are ignored", () => {
  let enterCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      enterCount += 1;
    }
  });
  context.emitRelation("relation-enter", {
    ruleId: "other-rule"
  });

  assert.equal(enterCount, 0);
});

test("callback payload fields are correct", () => {
  let payload = null;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter(nextPayload) {
      payload = nextPayload;
    }
  });

  context.emitRelation("relation-enter");

  assert.deepEqual(payload, {
    phase: "enter",
    hookId: "hero-character",
    sourceId: "hero-text",
    targetId: "hero-hitbox",
    sourceItemId: "overlap-source:hero-text",
    targetItemId: "overlap-target:hero-hitbox",
    sourceElement: context.sourceElement,
    targetElement: context.targetElement,
    sourceRect: makeSourceRect(),
    targetRect: makeTargetRect(),
    overlapRect: makeOverlapRect(),
    overlapRatio: 0.25,
    reason: "initial"
  });
});

test("callback rects are cloned", () => {
  let payload = null;
  const context = makeRelationContext();
  const event = makeRelationEvent("relation-enter");

  context.registry.registerHook({
    id: "hero-character",
    onEnter(nextPayload) {
      payload = nextPayload;
    }
  });

  context.spatial.emit(event);
  payload.sourceRect.left = 999;
  payload.targetRect.left = 999;
  payload.overlapRect.left = 999;

  assert.equal(event.sourceRect.left, 0);
  assert.equal(event.targetRect.left, 10);
  assert.equal(event.overlapRect.left, 10);
});

test("throwing enter callback is diagnosed and still allows later leave", () => {
  let leaveCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      throw new Error("enter failed");
    },
    onLeave() {
      leaveCount += 1;
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-leave");

  assert.equal(leaveCount, 1);
  assert.deepEqual(context.diagnostics.getSnapshot(), [
    {
      type: "callback-error",
      hookId: "hero-character",
      phase: "enter",
      sourceId: "hero-text",
      targetId: "hero-hitbox",
      errorMessage: "enter failed"
    }
  ]);
});

test("throwing leave callback does not prevent cleanup", () => {
  let enterCount = 0;
  const context = makeRelationContext();

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      enterCount += 1;
    },
    onLeave() {
      throw new Error("leave failed");
    }
  });

  context.emitRelation("relation-enter");
  context.emitRelation("relation-leave");
  context.emitRelation("relation-leave");
  context.emitRelation("relation-enter");

  assert.equal(enterCount, 2);
  assert.deepEqual(context.diagnostics.getSnapshot(), [
    {
      type: "callback-error",
      hookId: "hero-character",
      phase: "leave",
      sourceId: "hero-text",
      targetId: "hero-hitbox",
      errorMessage: "leave failed"
    }
  ]);
});

test("one failing pair does not block another pair", () => {
  const enteredTargets = [];
  const context = makeRelationContext({
    targets: [
      ["overlap-target:bad-hitbox", "bad-hitbox"],
      ["overlap-target:good-hitbox", "good-hitbox"]
    ]
  });

  context.registry.registerHook({
    id: "hero-character",
    onEnter(payload) {
      if (payload.targetId === "bad-hitbox") {
        throw new Error("bad target");
      }

      enteredTargets.push(payload.targetId);
    }
  });

  context.emitRelation("relation-enter", {
    targetItemId: "overlap-target:bad-hitbox"
  });
  context.emitRelation("relation-enter", {
    targetItemId: "overlap-target:good-hitbox"
  });

  assert.deepEqual(enteredTargets, ["good-hitbox"]);
  assert.equal(context.diagnostics.getSnapshot().length, 1);
}
);

test("callbacks run inside scheduling dispatch guard", () => {
  const calls = [];
  const scheduling = {
    runDuringDispatch(callback) {
      calls.push("start");
      callback();
      calls.push("end");
    }
  };
  const context = makeRelationContext({
    scheduling
  });

  context.registry.registerHook({
    id: "hero-character",
    onEnter() {
      calls.push("callback");
    }
  });

  context.emitRelation("relation-enter");

  assert.deepEqual(calls, [
    "start",
    "callback",
    "end"
  ]);
});

function makeRelationContext({
  sources = [["overlap-source:hero-text", "hero-text"]],
  targets = [["overlap-target:hero-hitbox", "hero-hitbox"]],
  scheduling
} = {}) {
  const diagnostics = initOverlapDiagnostics();
  const registry = initOverlapHookRegistry({
    diagnostics
  });
  const sourceElement = {
    name: "source"
  };
  const targetElement = {
    name: "target"
  };
  const snapshots = new Map([
    ...sources.map(([itemId, sourceId]) => {
      return [itemId, makeSourceSnapshot({
        sourceId,
        element: sourceElement
      })];
    }),
    ...targets.map(([itemId, targetId]) => {
      return [itemId, makeTargetSnapshot({
        targetId,
        element: targetElement
      })];
    })
  ]);
  const spatial = makeSpatialEmitter({
    snapshots
  });
  const relations = initOverlapRelations({
    spatial,
    registry,
    diagnostics,
    scheduling
  });

  return {
    diagnostics,
    registry,
    relations,
    sourceElement,
    targetElement,
    spatial,
    emitRelation(type, options) {
      spatial.emit(makeRelationEvent(type, options));
    }
  };
}

function makeSpatialEmitter({
  snapshots
}) {
  let listener = function noopListener() {};

  return {
    subscribe(nextListener) {
      listener = nextListener;

      return function unsubscribe() {
        listener = function noopListener() {};
      };
    },
    getSnapshot(id) {
      return snapshots.get(id) || null;
    },
    emit(event) {
      listener(event);
    }
  };
}

function makeSourceSnapshot({
  sourceId = "hero-text",
  element
}) {
  return {
    element,
    meta: {
      owner: "overlap-hooks",
      kind: "source",
      sourceId
    }
  };
}

function makeTargetSnapshot({
  targetId,
  element
}) {
  return {
    element,
    meta: {
      owner: "overlap-hooks",
      kind: "target",
      targetId,
      hookId: "hero-character"
    }
  };
}

function makeRelationEvent(type, {
  ruleId = "overlap-hooks",
  sourceItemId = "overlap-source:hero-text",
  targetItemId = "overlap-target:hero-hitbox",
  sourceRect = makeSourceRect(),
  targetRect = makeTargetRect(),
  overlapRect = makeOverlapRect()
} = {}) {
  return {
    type,
    ruleId,
    sourceId: sourceItemId,
    targetId: targetItemId,
    sourceRect,
    targetRect,
    overlapRect
  };
}

function makeSourceRect() {
  return {
    left: 0,
    top: 0,
    width: 20,
    height: 10,
    right: 20,
    bottom: 10
  };
}

function makeChangedSourceRect() {
  return {
    left: 1,
    top: 0,
    width: 20,
    height: 10,
    right: 21,
    bottom: 10
  };
}

function makeTargetRect() {
  return {
    left: 10,
    top: 0,
    width: 20,
    height: 10,
    right: 30,
    bottom: 10
  };
}

function makeChangedTargetRect() {
  return {
    left: 5,
    top: 0,
    width: 20,
    height: 10,
    right: 25,
    bottom: 10
  };
}

function makeOverlapRect() {
  return {
    left: 10,
    top: 0,
    width: 5,
    height: 10,
    right: 15,
    bottom: 10
  };
}

function makeChangedOverlapRect() {
  return {
    left: 10,
    top: 0,
    width: 10,
    height: 10,
    right: 20,
    bottom: 10
  };
}
