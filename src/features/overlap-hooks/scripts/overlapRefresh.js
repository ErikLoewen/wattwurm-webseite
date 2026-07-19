import {
  setupOverlapMutationObserver,
  setupOverlapWindowEvents
} from "./overlapRefreshEvents.js";
import {
  createScheduleQueue
} from "./overlapScheduleQueue.js";

export function initOverlapRefresh({
  spatial,
  spatialItems,
  root,
  window,
  document,
  refreshNow
} = {}) {
  let destroying = false;
  let destroyed = false;
  let isSpatialSubscribed = true;
  let dispatchDepth = 0;
  let refreshFrameId = null;
  const queuedSchedules = createScheduleQueue();
  const cleanupWindowEvents = setupOverlapWindowEvents({
    window,
    scheduleAll
  });
  const observer = setupOverlapMutationObserver({
    root,
    window,
    document,
    requestRefresh
  });
  const unsubscribeSpatialCore = spatial.subscribe((event) => {
    handleSpatialEvent(event);
  });

  return {
    refresh,
    requestRefresh,
    scheduleUpdate,
    runDuringDispatch,
    beginDestroy,
    unsubscribeSpatial,
    destroy
  };

  function refresh() {
    if (destroyed || destroying) {
      return null;
    }

    cancelRefreshFrame();
    return refreshNow();
  }

  function requestRefresh() {
    if (destroyed || destroying || refreshFrameId !== null) {
      return refreshFrameId;
    }

    refreshFrameId = requestFrame(window, () => {
      refreshFrameId = null;
      refresh();
    });

    return refreshFrameId;
  }

  function scheduleUpdate(options = {}) {
    if (destroyed || destroying) {
      return null;
    }

    if (dispatchDepth > 0) {
      queuedSchedules.add(options);
      return null;
    }

    return spatialItems.scheduleUpdate(options);
  }

  function runDuringDispatch(callback) {
    dispatchDepth += 1;

    try {
      return callback();
    } finally {
      dispatchDepth -= 1;

      if (dispatchDepth === 0 && !destroying) {
        flushQueuedSchedules();
      }
    }
  }

  function beginDestroy() {
    if (destroyed || destroying) {
      return;
    }

    destroying = true;
    queuedSchedules.clear();
    cancelRefreshFrame();
  }

  function unsubscribeSpatial() {
    if (!isSpatialSubscribed) {
      return;
    }

    isSpatialSubscribed = false;
    unsubscribeSpatialCore();
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    destroyed = true;
    destroying = false;
    queuedSchedules.clear();
    cancelRefreshFrame();
    cleanupWindowEvents();
    observer?.disconnect?.();
    unsubscribeSpatial();
  }

  function scheduleAll() {
    scheduleUpdate({
      reason: "overlap-hooks"
    });
  }

  function handleSpatialEvent(event) {
    if (event?.type !== "items-updated") {
      return;
    }

    const itemIds = spatialItems.getOwnedItemIdsForExternalItems(event.items);

    if (!itemIds.length) {
      return;
    }

    scheduleUpdate({
      itemIds,
      reason: "external-spatial-update"
    });
  }

  function flushQueuedSchedules() {
    if (!queuedSchedules.hasItems()) {
      return;
    }

    scheduleUpdate(queuedSchedules.consume());
  }

  function cancelRefreshFrame() {
    if (refreshFrameId === null) {
      return;
    }

    cancelFrame(window, refreshFrameId);
    refreshFrameId = null;
  }
}

function requestFrame(window, callback) {
  if (typeof window?.requestAnimationFrame === "function") {
    return window.requestAnimationFrame(callback);
  }

  return setTimeout(callback, 16);
}

function cancelFrame(window, frameId) {
  if (typeof window?.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(frameId);
    return;
  }

  clearTimeout(frameId);
}
