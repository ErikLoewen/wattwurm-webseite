import assert from "node:assert/strict";
import test from "node:test";

import {
  initOverlapRefresh
} from "./overlapRefresh.js";

test("scroll does not recompute document-space overlap pairs", () => {
  const context = makeRefreshContext();

  context.window.emit("scroll");

  assert.deepEqual(context.scheduledUpdates, []);
});

test("resize schedules owned items", () => {
  const context = makeRefreshContext();

  context.window.emit("resize");

  assert.deepEqual(context.scheduledUpdates, [
    {
      reason: "overlap-hooks"
    }
  ]);
});

test("child addition schedules refresh", () => {
  const context = makeRefreshContext();

  context.window.emitMutation({
    type: "childList",
    addedNodes: [{}]
  });

  assert.equal(context.refreshCount(), 0);
  context.window.runFrames();
  assert.equal(context.refreshCount(), 1);
});

test("child removal schedules refresh", () => {
  const context = makeRefreshContext();

  context.window.emitMutation({
    type: "childList",
    removedNodes: [{}]
  });
  context.window.runFrames();

  assert.equal(context.refreshCount(), 1);
});

test("relevant data attribute change schedules refresh", () => {
  const context = makeRefreshContext();

  context.window.emitMutation({
    type: "attributes",
    attributeName: "data-overlap-source"
  });
  context.window.runFrames();

  assert.equal(context.refreshCount(), 1);
});

test("style and class changes are not observed", () => {
  const context = makeRefreshContext();

  context.window.emitMutation({
    type: "attributes",
    attributeName: "style"
  });
  context.window.emitMutation({
    type: "attributes",
    attributeName: "class"
  });
  context.window.runFrames();

  assert.equal(context.refreshCount(), 0);
});

test("external same-element Spatial update schedules matching overlap item", () => {
  const context = makeRefreshContext({
    itemIdsForExternalItems: ["overlap-source:hero-text"]
  });

  context.spatial.emit({
    type: "items-updated",
    items: [{
      id: "editable:hero-text",
      element: {}
    }]
  });

  assert.deepEqual(context.scheduledUpdates, [
    {
      itemIds: ["overlap-source:hero-text"],
      reason: "external-spatial-update"
    }
  ]);
});

test("unrelated element update is ignored", () => {
  const context = makeRefreshContext();

  context.spatial.emit({
    type: "items-updated",
    items: [{
      id: "other-item",
      element: {}
    }]
  });

  assert.deepEqual(context.scheduledUpdates, []);
});

test("own item update does not loop", () => {
  const context = makeRefreshContext();

  context.spatial.emit({
    type: "items-updated",
    items: [{
      id: "overlap-source:hero-text",
      element: {},
      meta: {
        owner: "overlap-hooks"
      }
    }]
  });

  assert.deepEqual(context.scheduledUpdates, []);
});

test("callback may schedule update without recursive dispatch", () => {
  const context = makeRefreshContext();

  context.refresh.runDuringDispatch(() => {
    context.refresh.scheduleUpdate({
      sourceIds: ["hero-text"],
      reason: "callback"
    });

    assert.deepEqual(context.scheduledUpdates, []);
  });

  assert.deepEqual(context.scheduledUpdates, [
    {
      itemIds: [],
      sourceIds: ["hero-text"],
      targetIds: [],
      reason: "callback"
    }
  ]);
});

test("several queued requests merge into one schedule", () => {
  const context = makeRefreshContext();

  context.refresh.runDuringDispatch(() => {
    context.refresh.scheduleUpdate({
      sourceIds: ["hero-text"],
      reason: "first"
    });
    context.refresh.scheduleUpdate({
      targetIds: ["hero-hitbox"],
      reason: "second"
    });
    context.refresh.scheduleUpdate({
      sourceIds: ["hero-text"]
    });
  });

  assert.deepEqual(context.scheduledUpdates, [
    {
      itemIds: [],
      sourceIds: ["hero-text"],
      targetIds: ["hero-hitbox"],
      reason: "overlap-hooks"
    }
  ]);
});

test("queued all-items request wins over specific queued IDs", () => {
  const context = makeRefreshContext();

  context.refresh.runDuringDispatch(() => {
    context.refresh.scheduleUpdate({
      sourceIds: ["hero-text"]
    });
    context.refresh.scheduleUpdate();
  });

  assert.deepEqual(context.scheduledUpdates, [
    {
      reason: undefined
    }
  ]);
});

test("queued empty ID request does not schedule all items", () => {
  const context = makeRefreshContext();

  context.refresh.runDuringDispatch(() => {
    context.refresh.scheduleUpdate({
      sourceIds: ""
    });
  });

  assert.deepEqual(context.scheduledUpdates, []);
});

test("throwing dispatch does not leave scheduling stuck", () => {
  const context = makeRefreshContext();

  assert.throws(() => {
    context.refresh.runDuringDispatch(() => {
      throw new Error("callback failed");
    });
  }, /callback failed/);
  context.refresh.scheduleUpdate({
    sourceIds: ["hero-text"]
  });

  assert.deepEqual(context.scheduledUpdates, [
    {
      sourceIds: ["hero-text"]
    }
  ]);
});

test("beginDestroy clears queued schedules", () => {
  const context = makeRefreshContext();

  context.refresh.runDuringDispatch(() => {
    context.refresh.scheduleUpdate({
      sourceIds: ["hero-text"]
    });
    context.refresh.beginDestroy();
  });

  assert.deepEqual(context.scheduledUpdates, []);
});

test("destroy removes listeners and observer", () => {
  const context = makeRefreshContext({
    itemIdsForExternalItems: ["overlap-source:hero-text"]
  });

  context.refresh.destroy();
  context.window.emit("scroll");
  context.window.emit("resize");
  context.window.emitMutation({
    type: "childList",
    addedNodes: [{}]
  });
  context.window.runFrames();
  context.spatial.emit({
    type: "items-updated",
    items: [{
      id: "editable:hero-text",
      element: {}
    }]
  });

  assert.deepEqual(context.scheduledUpdates, []);
  assert.equal(context.window.getObservers()[0].disconnected, true);
});

function makeRefreshContext({
  itemIdsForExternalItems = []
} = {}) {
  let refreshCalls = 0;
  const scheduledUpdates = [];
  const spatial = makeSpatialEmitter();
  const window = makeWindow();
  const root = {};
  const spatialItems = {
    scheduleUpdate(options = {}) {
      scheduledUpdates.push(options);
      return scheduledUpdates.length;
    },
    getOwnedItemIdsForExternalItems() {
      return itemIdsForExternalItems;
    }
  };
  const refresh = initOverlapRefresh({
    spatial,
    spatialItems,
    root,
    window,
    refreshNow() {
      refreshCalls += 1;
      return {
        sources: [],
        targets: [],
        changedItemIds: []
      };
    }
  });

  return {
    refresh,
    scheduledUpdates,
    spatial,
    window,
    refreshCount() {
      return refreshCalls;
    }
  };
}

function makeSpatialEmitter() {
  const listeners = new Set();

  return {
    subscribe(listener) {
      listeners.add(listener);

      return function unsubscribe() {
        listeners.delete(listener);
      };
    },
    emit(event) {
      listeners.forEach((listener) => {
        listener(event);
      });
    }
  };
}

function makeWindow() {
  const listenersByType = new Map();
  const frames = new Map();
  const observers = [];
  let nextFrameId = 1;

  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.options = null;
      this.disconnected = false;
      observers.push(this);
    }

    observe(root, options) {
      this.root = root;
      this.options = options;
    }

    disconnect() {
      this.disconnected = true;
    }
  }

  return {
    MutationObserver: FakeMutationObserver,
    addEventListener(type, listener) {
      if (!listenersByType.has(type)) {
        listenersByType.set(type, new Set());
      }

      listenersByType.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      listenersByType.get(type)?.delete(listener);
    },
    requestAnimationFrame(callback) {
      const frameId = nextFrameId;

      nextFrameId += 1;
      frames.set(frameId, callback);

      return frameId;
    },
    cancelAnimationFrame(frameId) {
      frames.delete(frameId);
    },
    emit(type) {
      listenersByType.get(type)?.forEach((listener) => {
        listener();
      });
    },
    emitMutation(mutation) {
      observers.forEach((observer) => {
        if (shouldDeliverMutation(observer, mutation)) {
          observer.callback([mutation]);
        }
      });
    },
    runFrames() {
      Array.from(frames.entries()).forEach(([frameId, callback]) => {
        frames.delete(frameId);
        callback();
      });
    },
    getObservers() {
      return observers;
    }
  };
}

function shouldDeliverMutation(observer, mutation) {
  if (observer.disconnected) {
    return false;
  }

  if (mutation.type === "childList") {
    return observer.options?.childList === true;
  }

  if (mutation.type !== "attributes") {
    return false;
  }

  return observer.options?.attributeFilter?.includes(mutation.attributeName);
}
