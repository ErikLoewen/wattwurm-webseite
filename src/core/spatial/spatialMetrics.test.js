import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "./index.js";
import { createSpatialMetrics } from "./spatialMetrics.js";

test("getMetrics returns an object", () => {
  const spatial = initSpatial();
  const metrics = spatial.getMetrics();

  assert.equal(typeof metrics, "object");
  assert.equal(metrics.flushCount, 0);
  assert.deepEqual(metrics.lastDirtyItemIds, []);
});

test("resetMetrics resets counters", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();

  const metrics = spatial.resetMetrics();

  assert.equal(metrics.flushCount, 0);
  assert.equal(metrics.scheduledFlushCount, 0);
  assert.equal(metrics.rectReadCount, 0);
  assert.equal(metrics.lastUpdatedAt, 0);
  assert.deepEqual(metrics.lastDirtyItemIds, []);
});

test("flush updates flush metrics", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial({
    requestAnimationFrame: frameQueue.requestAnimationFrame,
    cancelAnimationFrame: frameQueue.cancelAnimationFrame
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();

  const metrics = spatial.getMetrics();

  assert.equal(metrics.scheduledFlushCount, 1);
  assert.equal(metrics.flushCount, 1);
  assert.equal(metrics.lastDirtyItemCount, 1);
  assert.deepEqual(metrics.lastDirtyItemIds, ["item-1"]);
  assert.equal(typeof metrics.lastFlushDurationMs, "number");
  assert.equal(metrics.lastUpdatedAt > 0, true);
});

test("rect cache updates rect read metrics", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-valid",
    roles: ["text"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });
  spatial.registerItem({
    id: "item-invalid",
    roles: ["text"],
    getRect() {
      return makeRect(0, 0, 0, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-valid", "item-invalid"]
  });
  spatial.flush();

  const metrics = spatial.getMetrics();

  assert.equal(metrics.rectReadCount, 2);
  assert.equal(metrics.invalidRectCount, 1);
});

test("rule engine updates rule metrics", () => {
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

  spatial.scheduleUpdate({
    ids: ["source-1", "target-1"]
  });
  spatial.flush();

  targetRect.left = 2;
  targetRect.top = 2;
  spatial.scheduleUpdate({
    ids: ["target-1"]
  });
  spatial.flush();

  targetRect.left = 20;
  targetRect.top = 20;
  spatial.scheduleUpdate({
    ids: ["target-1"]
  });
  spatial.flush();

  const metrics = spatial.getMetrics();

  assert.equal(metrics.ruleCheckCount > 0, true);
  assert.equal(metrics.pairCheckCount > 0, true);
  assert.equal(metrics.relationEnterCount, 1);
  assert.equal(metrics.relationUpdateCount, 1);
  assert.equal(metrics.relationLeaveCount, 1);
});

test("metrics subscription emits after flush", () => {
  const spatial = initSpatial();
  const snapshots = [];

  spatial.subscribeMetrics((metrics) => {
    snapshots.push(metrics);
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return makeRect(0, 0, 10, 10);
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();

  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0].flushCount, 1);
  assert.deepEqual(snapshots[0].lastDirtyItemIds, ["item-1"]);
});

test("destroy clears metric listeners", () => {
  const metrics = createSpatialMetrics();
  let calls = 0;

  metrics.subscribe(() => {
    calls += 1;
  });

  metrics.resetMetrics();

  assert.equal(calls, 1);

  metrics.destroy();
  metrics.resetMetrics();

  assert.equal(calls, 1);
});

function makeFrameQueue() {
  return {
    requestAnimationFrame(callback) {
      return setTimeout(() => {
        callback(0);
      }, 0);
    },
    cancelAnimationFrame(timeoutId) {
      clearTimeout(timeoutId);
    }
  };
}

function makeRect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height
  };
}
