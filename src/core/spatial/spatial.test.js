import assert from "node:assert/strict";
import test from "node:test";

import {
  expandRect,
  getOverlapRect,
  initSpatial,
  isValidRect,
  normalizeRect,
  rectEquals,
  rectsOverlap,
  unionRects
} from "./index.js";

test("normalize valid rect", () => {
  assert.deepEqual(normalizeRect({
    left: 10,
    top: 20,
    width: 30,
    height: 40
  }), {
    x: 10,
    y: 20,
    left: 10,
    top: 20,
    width: 30,
    height: 40,
    right: 40,
    bottom: 60
  });
});

test("reject invalid rect", () => {
  assert.equal(normalizeRect({
    left: 10,
    top: 20,
    width: -1,
    height: 40
  }), null);

  assert.equal(isValidRect({
    left: 0,
    top: 0,
    width: 0,
    height: 10
  }), false);
});

test("rect overlap", () => {
  assert.equal(rectsOverlap(
    { left: 0, top: 0, width: 10, height: 10 },
    { left: 5, top: 5, width: 10, height: 10 }
  ), true);

  assert.equal(rectsOverlap(
    { left: 0, top: 0, width: 10, height: 10 },
    { left: 10, top: 10, width: 5, height: 5 }
  ), false);
});

test("overlap rect", () => {
  assert.deepEqual(getOverlapRect(
    { left: 0, top: 0, width: 10, height: 10 },
    { left: 5, top: 4, width: 10, height: 8 }
  ), {
    x: 5,
    y: 4,
    left: 5,
    top: 4,
    width: 5,
    height: 6,
    right: 10,
    bottom: 10
  });
});

test("expand rect", () => {
  assert.deepEqual(expandRect(
    { left: 10, top: 10, width: 20, height: 30 },
    5
  ), {
    x: 5,
    y: 5,
    left: 5,
    top: 5,
    width: 30,
    height: 40,
    right: 35,
    bottom: 45
  });
});

test("union rect", () => {
  assert.deepEqual(unionRects([
    { left: 10, top: 10, width: 10, height: 10 },
    { left: 5, top: 12, width: 20, height: 8 }
  ]), {
    x: 5,
    y: 10,
    left: 5,
    top: 10,
    width: 20,
    height: 10,
    right: 25,
    bottom: 20
  });
});

test("rect equality", () => {
  assert.equal(rectEquals(
    { left: 1, top: 2, width: 3, height: 4 },
    { x: 1, y: 2, width: 3, height: 4 }
  ), true);

  assert.equal(rectEquals(
    { left: 1, top: 2, width: 3, height: 4 },
    { left: 1, top: 2, width: 4, height: 4 }
  ), false);
});

test("register item", () => {
  const spatial = initSpatial();
  const getRect = () => {
    return {
      left: 1,
      top: 2,
      width: 3,
      height: 4
    };
  };
  const itemRef = spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect
  });
  const snapshot = spatial.getSnapshot("item-1");

  assert.equal(itemRef.id, "item-1");
  assert.equal(snapshot.id, "item-1");
  assert.deepEqual(snapshot.roles, ["text"]);
  assert.equal(snapshot.element, null);
  assert.equal(snapshot.getRect, getRect);
  assert.equal(snapshot.enabled, true);
  assert.equal(snapshot.meta, null);
  assert.equal(snapshot.rect, null);
});

test("unregister item", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 1,
        top: 2,
        width: 3,
        height: 4
      };
    }
  });

  assert.equal(spatial.unregisterItem("item-1"), true);
  assert.equal(spatial.getSnapshot("item-1"), null);
});

test("update item", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    meta: {
      kind: "title"
    }
  });

  const snapshot = spatial.updateItem("item-1", {
    roles: ["text", "xor-text"],
    enabled: false,
    meta: {
      kind: "body"
    }
  });

  assert.equal(snapshot.id, "item-1");
  assert.deepEqual(snapshot.roles, ["text", "xor-text"]);
  assert.equal(snapshot.enabled, false);
  assert.deepEqual(snapshot.meta, {
    kind: "body"
  });
});

test("list ids by role", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text", "selected"]
  });
  spatial.registerItem({
    id: "item-2",
    roles: ["image"]
  });

  assert.deepEqual(spatial.listItemIds({
    role: "text"
  }), ["item-1"]);
});

test("get cached rect", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 10,
        top: 20,
        width: 30,
        height: 40
      };
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();

  assert.deepEqual(spatial.getRect("item-1"), {
    x: 10,
    y: 20,
    left: 10,
    top: 20,
    width: 30,
    height: 40,
    right: 40,
    bottom: 60
  });
});

test("scheduleUpdate batches updates", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial({
    requestAnimationFrame: frameQueue.requestAnimationFrame,
    cancelAnimationFrame: frameQueue.cancelAnimationFrame
  });
  const events = [];

  spatial.subscribe((event) => {
    if (event.type === "items-updated") {
      events.push(event);
    }
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 1,
        top: 2,
        width: 3,
        height: 4
      };
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"],
    reason: "first"
  });
  spatial.scheduleUpdate({
    ids: ["item-1"],
    reason: "second"
  });

  assert.equal(events.length, 0);
  assert.equal(frameQueue.getPendingCount(), 1);

  frameQueue.runNext();

  assert.equal(events.length, 1);
  assert.deepEqual(events[0].ids, ["item-1"]);
  assert.deepEqual(events[0].reasons, ["first", "second"]);
});

test("scheduleUpdate coalesces multiple ids", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial({
    requestAnimationFrame: frameQueue.requestAnimationFrame,
    cancelAnimationFrame: frameQueue.cancelAnimationFrame
  });
  const events = [];

  spatial.subscribe((event) => {
    if (event.type === "items-updated") {
      events.push(event);
    }
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 1,
        top: 2,
        width: 3,
        height: 4
      };
    }
  });
  spatial.registerItem({
    id: "item-2",
    roles: ["text"],
    getRect() {
      return {
        left: 5,
        top: 6,
        width: 7,
        height: 8
      };
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1", "item-1"],
    reason: "first"
  });
  spatial.scheduleUpdate({
    ids: ["item-2", "item-1"],
    reason: "second"
  });

  assert.equal(frameQueue.getPendingCount(), 1);

  frameQueue.runNext();

  assert.equal(events.length, 1);
  assert.deepEqual(events[0].ids, ["item-1", "item-2"]);
});

test("flush updates dirty items", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 1,
        top: 2,
        width: 3,
        height: 4
      };
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });

  const event = spatial.flush();

  assert.equal(event.type, "items-updated");
  assert.deepEqual(event.ids, ["item-1"]);
});

test("flush reads only dirty ids where possible", () => {
  const spatial = initSpatial();
  const readCounts = {
    "item-1": 0,
    "item-2": 0,
    "item-3": 0
  };

  ["item-1", "item-2", "item-3"].forEach((id, index) => {
    spatial.registerItem({
      id,
      roles: ["text"],
      getRect() {
        readCounts[id] += 1;

        return {
          left: index,
          top: index,
          width: 10,
          height: 10
        };
      }
    });
  });

  spatial.scheduleUpdate({
    ids: ["item-2"]
  });
  spatial.flush();

  assert.deepEqual(readCounts, {
    "item-1": 0,
    "item-2": 1,
    "item-3": 0
  });
});

test("flush skips empty items-updated event", () => {
  const spatial = initSpatial();
  const events = [];

  spatial.subscribe((event) => {
    if (event.type === "items-updated") {
      events.push(event);
    }
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    enabled: false,
    getRect() {
      throw new Error("Disabled item should not read rects.");
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });

  assert.equal(spatial.flush(), null);
  assert.equal(events.length, 0);
});

test("subscribe receives events", () => {
  const spatial = initSpatial();
  const eventTypes = [];

  spatial.subscribe((event) => {
    eventTypes.push(event.type);
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 1,
        top: 2,
        width: 3,
        height: 4
      };
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });
  spatial.flush();
  spatial.unregisterItem("item-1");

  assert.deepEqual(eventTypes, [
    "item-registered",
    "items-updated",
    "item-unregistered"
  ]);
});

test("destroy clears state", () => {
  const spatial = initSpatial();

  spatial.registerItem({
    id: "item-1",
    roles: ["text"]
  });

  spatial.destroy();

  assert.deepEqual(spatial.listItemIds(), []);
  assert.equal(spatial.getRect("item-1"), null);
  assert.equal(spatial.getSnapshot("item-1"), null);
  assert.equal(spatial.flush(), null);
});

test("destroy cancels pending frame", () => {
  const frameQueue = makeFrameQueue();
  const spatial = initSpatial({
    requestAnimationFrame: frameQueue.requestAnimationFrame,
    cancelAnimationFrame: frameQueue.cancelAnimationFrame
  });

  spatial.registerItem({
    id: "item-1",
    roles: ["text"],
    getRect() {
      return {
        left: 1,
        top: 2,
        width: 3,
        height: 4
      };
    }
  });

  spatial.scheduleUpdate({
    ids: ["item-1"]
  });

  assert.equal(frameQueue.getPendingCount(), 1);

  spatial.destroy();

  assert.equal(frameQueue.getPendingCount(), 0);
});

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
    },

    getPendingCount() {
      return callbacks.size;
    }
  };
}
