import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "./index.js";
import { createInteractionRules } from "./interactionRules.js";

test("register rule", () => {
  const spatial = initSpatial();
  const ruleRef = spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });

  assert.equal(ruleRef.id, "rule-1");
  assert.equal(typeof ruleRef.update, "function");
  assert.equal(typeof ruleRef.unregister, "function");
});

test("unregister rule", () => {
  const spatial = initSpatial();
  const relationEvents = [];

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  registerOverlapItems(spatial);

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  assert.equal(spatial.unregisterRule("rule-1"), true);
  assert.deepEqual(relationEvents.map((event) => {
    return event.type;
  }), [
    "relation-enter",
    "relation-leave"
  ]);
});

test("rule matching by sourceRole and targetRole", () => {
  const spatial = initSpatial();
  const relationEvents = [];

  spatial.subscribe((event) => {
    if (event.type === "relation-enter") {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });

  spatial.registerItem({
    id: "source-1",
    roles: ["source"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "other-1",
    roles: ["other"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "target-1",
    roles: ["target"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["source-1", "other-1", "target-1"]
  });
  spatial.flush();

  assert.deepEqual(relationEvents.map((event) => {
    return [event.sourceId, event.targetId];
  }), [
    ["source-1", "target-1"]
  ]);
});

test("relation checks skip unrelated roles", () => {
  let listCalls = 0;
  const interactionRules = createInteractionRules({
    emit() {},
    getSnapshotById() {
      throw new Error("Rule check should skip unrelated item snapshots.");
    },
    listItemIds() {
      listCalls += 1;
      return [];
    }
  });

  interactionRules.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });

  interactionRules.handleItemsUpdated({
    ids: ["other-1"],
    items: [{
      id: "other-1",
      roles: ["other"],
      enabled: true,
      rect: makeRect(0, 0, 10, 10)
    }]
  });

  assert.equal(listCalls, 0);
});

test("overlap enter event", () => {
  const spatial = initSpatial();
  const relationEvents = [];

  spatial.subscribe((event) => {
    if (event.type === "relation-enter") {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  registerOverlapItems(spatial);

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  assert.equal(relationEvents.length, 1);
  assert.deepEqual(relationEvents[0].overlapRect, {
    x: 5,
    y: 5,
    left: 5,
    top: 5,
    width: 5,
    height: 5,
    right: 10,
    bottom: 10
  });
});

test("overlap update event", () => {
  const spatial = initSpatial();
  const relationEvents = [];
  const targetRectState = {
    left: 5,
    top: 5,
    width: 10,
    height: 10
  };

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  spatial.registerItem({
    id: "source-1",
    roles: ["source"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "target-1",
    roles: ["target"],
    getRect() {
      return targetRectState;
    }
  });

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  targetRectState.left = 2;
  targetRectState.top = 2;
  spatial.scheduleUpdate({
    ids: ["target-1"]
  });
  spatial.flush();

  assert.deepEqual(relationEvents.map((event) => {
    return event.type;
  }), [
    "relation-enter",
    "relation-update"
  ]);
  assert.deepEqual(relationEvents[1].overlapRect, {
    x: 2,
    y: 2,
    left: 2,
    top: 2,
    width: 8,
    height: 8,
    right: 10,
    bottom: 10
  });
});

test("overlap leave event", () => {
  const spatial = initSpatial();
  const relationEvents = [];
  const targetRectState = {
    left: 5,
    top: 5,
    width: 10,
    height: 10
  };

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  spatial.registerItem({
    id: "source-1",
    roles: ["source"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "target-1",
    roles: ["target"],
    getRect() {
      return targetRectState;
    }
  });

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  targetRectState.left = 20;
  targetRectState.top = 20;
  spatial.scheduleUpdate({
    ids: ["target-1"]
  });
  spatial.flush();

  assert.deepEqual(relationEvents.map((event) => {
    return event.type;
  }), [
    "relation-enter",
    "relation-leave"
  ]);
});

test("disabled rule does not emit", () => {
  const spatial = initSpatial();
  const relationEvents = [];
  const ruleRef = spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  const updatedRule = ruleRef.update({
    enabled: false
  });

  registerOverlapItems(spatial);
  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  assert.equal(updatedRule.enabled, false);
  assert.equal(relationEvents.length, 0);
});

test("disabled item does not emit", () => {
  const spatial = initSpatial();
  const relationEvents = [];

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  spatial.registerItem({
    id: "source-1",
    roles: ["source"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "target-1",
    roles: ["target"],
    enabled: false,
    getRect() {
      return makeRect(5, 5, 10, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  assert.equal(relationEvents.length, 0);
});

test("unregister item emits leave for active relation", () => {
  const spatial = initSpatial();
  const relationEvents = [];

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  registerOverlapItems(spatial);

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();
  spatial.unregisterItem("target-1");

  assert.deepEqual(relationEvents.map((event) => {
    return event.type;
  }), [
    "relation-enter",
    "relation-leave"
  ]);
});

test("destroy clears rules and relations", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial({
    requestAnimationFrame: frameQueue.requestAnimationFrame,
    cancelAnimationFrame: frameQueue.cancelAnimationFrame
  });
  const relationEvents = [];
  const targetRectState = {
    left: 5,
    top: 5,
    width: 10,
    height: 10
  };

  spatial.subscribe((event) => {
    if (event.type.startsWith("relation-")) {
      relationEvents.push(event);
    }
  });

  spatial.registerRule({
    id: "rule-1",
    sourceRole: "source",
    targetRole: "target",
    match: "overlap"
  });
  spatial.registerItem({
    id: "source-1",
    roles: ["source"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "target-1",
    roles: ["target"],
    getRect() {
      return targetRectState;
    }
  });

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  targetRectState.left = 2;
  targetRectState.top = 2;
  spatial.scheduleUpdate({
    ids: ["target-1"]
  });
  spatial.destroy();
  frameQueue.runNext();

  assert.deepEqual(relationEvents.map((event) => {
    return event.type;
  }), [
    "relation-enter"
  ]);
});

function registerOverlapItems(spatial) {
  spatial.registerItem({
    id: "source-1",
    roles: ["source"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "target-1",
    roles: ["target"],
    getRect() {
      return makeRect(5, 5, 10, 10);
    }
  });
}

function makeRect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height
  };
}

function makeFrameQueue() {
  let nextId = 1;
  const callbacks = new Map();

  return {
    requestAnimationFrame(callback) {
      const id = nextId;

      nextId += 1;
      callbacks.set(id, callback);

      return id;
    },

    cancelAnimationFrame(id) {
      callbacks.delete(id);
    },

    runNext() {
      const nextEntry = callbacks.entries().next().value;

      if (!nextEntry) {
        return;
      }

      const [id, callback] = nextEntry;

      callbacks.delete(id);
      callback(0);
    }
  };
}
