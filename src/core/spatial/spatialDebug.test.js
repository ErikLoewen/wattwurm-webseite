import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "./index.js";

test("debug snapshot returns item summaries", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["editable-element", "xor-text"],
    enabled: true,
    meta: {
      kind: "text"
    },
    getRect() {
      return makeRect(10, 20, 30, 40);
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();

  const snapshot = spatial.getDebugSnapshot();

  assert.equal(snapshot.items.length, 1);
  assert.deepEqual(snapshot.items[0], {
    id: "item-1",
    roles: ["editable-element", "xor-text"],
    enabled: true,
    hasRect: true,
    rect: {
      left: 10,
      top: 20,
      width: 30,
      height: 40
    },
    meta: {
      kind: "text"
    }
  });
});

test("debug snapshot does not expose DOM elements", () => {
  const spatial = initSpatial();
  const element = {
    nodeType: 1,
    getBoundingClientRect() {
      return makeRect(0, 0, 10, 10);
    }
  };

  spatial.registerItem({
    id: "item-1",
    roles: ["editable-element"],
    element,
    meta: {
      element,
      nested: {
        node: element
      }
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();

  const snapshot = spatial.getDebugSnapshot();

  assert.equal("element" in snapshot.items[0], false);
  assert.equal("getRect" in snapshot.items[0], false);
  assert.deepEqual(snapshot.items[0].meta, {
    nested: {}
  });
});

test("debug snapshot tracks relation events and invalid rect ids", () => {
  const spatial = initSpatial();
  const targetRect = {
    left: 5,
    top: 5,
    width: 10,
    height: 10
  };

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
      return targetRect;
    }
  });
  spatial.registerItem({
    id: "invalid-1",
    roles: ["target"],
    getRect() {
      return makeRect(0, 0, 0, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1", "invalid-1"]
  });
  spatial.flush();

  const snapshot = spatial.getDebugSnapshot();

  assert.deepEqual(snapshot.lastDirtyRoles, ["source", "target"]);
  assert.deepEqual(snapshot.lastInvalidRectIds, ["invalid-1"]);
  assert.deepEqual(snapshot.lastRelationEvents, [{
    type: "relation-enter",
    ruleId: "rule-1",
    sourceId: "source-1",
    targetId: "target-1",
    overlapRect: {
      left: 5,
      top: 5,
      width: 5,
      height: 5
    }
  }]);
  assert.deepEqual(snapshot.overlapPairs, [{
    ruleId: "rule-1",
    sourceId: "source-1",
    targetId: "target-1",
    overlapRect: {
      left: 5,
      top: 5,
      width: 5,
      height: 5
    }
  }]);
});

function makeRect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height
  };
}
