import { createSpatialEvents } from "./spatialEvents.js";
import { createSpatialRegistry } from "./spatialRegistry.js";
import { createRectCache } from "./rectCache.js";
import { createSpatialScheduler } from "./spatialScheduler.js";
import { createInteractionRules } from "./interactionRules.js";
import { createSpatialMetrics } from "./spatialMetrics.js";
import { createSpatialDebugState } from "./spatialDebugState.js";

export {
  normalizeRect,
  isValidRect,
  rectsOverlap,
  getOverlapRect,
  expandRect,
  unionRects,
  rectEquals
} from "./rectUtils.js";

export function initSpatial(options = {}) {
  let destroyed = false;

  const events = createSpatialEvents();
  const registry = createSpatialRegistry();
  const metrics = createSpatialMetrics();
  const debugState = createSpatialDebugState({
    getMetrics: metrics.getMetrics,
    getSnapshotById: getSnapshot,
    listItemIds: registry.listItemIds
  });
  const rectCache = createRectCache({
    getItemById: registry.getItem,
    metrics
  });
  const interactionRules = createInteractionRules({
    emit: events.emit,
    getSnapshotById: getSnapshot,
    listItemIds: registry.listItemIds,
    metrics
  });
  const scheduler = createSpatialScheduler({
    onFlush: handleFlush,
    requestAnimationFrame: getRequestAnimationFrame(options),
    cancelAnimationFrame: getCancelAnimationFrame(options),
    metrics
  });
  const unsubscribeDebugTracking = events.subscribe((event) => {
    debugState.handleEvent(event);
  });

  function registerItem(itemDef) {
    ensureActive();

    const item = registry.registerItem(itemDef);
    const snapshot = getSnapshot(item.id);

    events.emit({
      type: "item-registered",
      id: item.id,
      item: snapshot
    });

    return {
      id: item.id,
      update(patch) {
        return updateItem(item.id, patch);
      },
      unregister() {
        return unregisterItem(item.id);
      }
    };
  }

  function registerRule(ruleDef) {
    ensureActive();

    const rule = interactionRules.registerRule(ruleDef);

    return {
      id: rule.id,
      update(patch) {
        return updateRule(rule.id, patch);
      },
      unregister() {
        return unregisterRule(rule.id);
      }
    };
  }

  function unregisterItem(id) {
    ensureActive();

    const snapshot = getSnapshot(id);

    if (!snapshot) {
      return false;
    }

    interactionRules.clearItemRelations(id);
    registry.unregisterItem(id);
    rectCache.clearRect(id);

    events.emit({
      type: "item-unregistered",
      id,
      item: snapshot
    });

    return true;
  }

  function unregisterRule(id) {
    ensureActive();

    return interactionRules.unregisterRule(id);
  }

  function updateItem(id, patch) {
    ensureActive();

    const previousSnapshot = registry.getSnapshot(id);
    const nextItem = registry.updateItem(id, patch);

    if (!nextItem) {
      return null;
    }

    if (shouldClearItemRelations(previousSnapshot, nextItem, patch)) {
      interactionRules.clearItemRelations(id);
    }

    if (previousSnapshot?.enabled && !nextItem.enabled) {
      rectCache.clearRect(id);
    }

    return getSnapshot(id);
  }

  function updateRule(id, patch) {
    ensureActive();

    return interactionRules.updateRule(id, patch);
  }

  function listItemIds(options) {
    if (destroyed) {
      return [];
    }

    return registry.listItemIds(options);
  }

  function getRect(id) {
    if (destroyed) {
      return null;
    }

    return rectCache.getRect(id);
  }

  function getSnapshot(id) {
    if (destroyed) {
      return null;
    }

    const item = registry.getSnapshot(id);

    if (!item) {
      return null;
    }

    return {
      ...item,
      rect: rectCache.getRect(id)
    };
  }

  function scheduleUpdate(updateOptions) {
    if (destroyed) {
      return null;
    }

    return scheduler.scheduleUpdate(updateOptions);
  }

  function flush() {
    if (destroyed) {
      return null;
    }

    return scheduler.flush();
  }

  function subscribe(listener) {
    if (destroyed) {
      return function unsubscribe() {};
    }

    return events.subscribe(listener);
  }

  function getMetrics() {
    return metrics.getMetrics();
  }

  function resetMetrics() {
    if (destroyed) {
      return metrics.getMetrics();
    }

    return metrics.resetMetrics();
  }

  function subscribeMetrics(listener) {
    if (destroyed) {
      return function unsubscribe() {};
    }

    return metrics.subscribe(listener);
  }

  function getDebugSnapshot() {
    if (destroyed) {
      return null;
    }

    return debugState.getSnapshot();
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    destroyed = true;
    scheduler.destroy();
    interactionRules.destroy();
    rectCache.destroy();
    registry.destroy();
    debugState.destroy();
    unsubscribeDebugTracking();
    events.destroy();
    metrics.destroy();
  }

  return {
    registerItem,
    registerRule,
    unregisterItem,
    unregisterRule,
    updateItem,
    updateRule,
    listItemIds,
    getRect,
    getSnapshot,
    scheduleUpdate,
    flush,
    subscribe,
    getMetrics,
    resetMetrics,
    subscribeMetrics,
    getDebugSnapshot,
    destroy
  };

  function handleFlush(batch) {
    const flushStart = getNow();
    const targetIds = batch.updateAll ? registry.listItemIds() : batch.ids;
    const updates = rectCache.refreshItems(targetIds);
    const items = updates.map((update) => {
      const item = registry.getSnapshot(update.id);

      if (!item) {
        return null;
      }

      return {
        ...item,
        rect: update.rect
      };
    }).filter(Boolean);

    if (!items.length) {
      debugState.recordFlush({
        dirtyIds: targetIds,
        items
      });
      metrics.recordFlush({
        dirtyItemIds: targetIds,
        durationMs: getNow() - flushStart
      });

      return null;
    }

    const event = {
      type: "items-updated",
      ids: items.map((item) => {
        return item.id;
      }),
      items,
      reasons: batch.reasons
    };

    events.emit(event);
    interactionRules.handleItemsUpdated({
      ids: event.ids,
      items,
      updateAll: batch.updateAll
    });
    debugState.recordFlush({
      dirtyIds: targetIds,
      items
    });

    metrics.recordFlush({
      dirtyItemIds: targetIds,
      durationMs: getNow() - flushStart
    });

    return event;
  }

  function ensureActive() {
    if (destroyed) {
      throw new Error("Spatial core is destroyed.");
    }
  }
}

function shouldClearItemRelations(previousItem, nextItem, patch = {}) {
  if (!previousItem || !nextItem) {
    return false;
  }

  if (previousItem.enabled !== nextItem.enabled) {
    return true;
  }

  if ("meta" in patch) {
    return true;
  }

  return haveRolesChanged(previousItem.roles, nextItem.roles);
}

function haveRolesChanged(firstRoles = [], secondRoles = []) {
  if (firstRoles.length !== secondRoles.length) {
    return true;
  }

  return firstRoles.some((role, index) => {
    return role !== secondRoles[index];
  });
}

function getRequestAnimationFrame(options) {
  if (typeof options.requestAnimationFrame === "function") {
    return options.requestAnimationFrame;
  }

  if (
    typeof window !== "undefined" &&
    typeof window.requestAnimationFrame === "function"
  ) {
    return window.requestAnimationFrame.bind(window);
  }

  return function requestAnimationFrameFallback(callback) {
    return setTimeout(() => {
      callback(Date.now());
    }, 16);
  };
}

function getCancelAnimationFrame(options) {
  if (typeof options.cancelAnimationFrame === "function") {
    return options.cancelAnimationFrame;
  }

  if (
    typeof window !== "undefined" &&
    typeof window.cancelAnimationFrame === "function"
  ) {
    return window.cancelAnimationFrame.bind(window);
  }

  return function cancelAnimationFrameFallback(timeoutId) {
    clearTimeout(timeoutId);
  };
}

function getNow() {
  if (
    typeof globalThis.performance !== "undefined" &&
    typeof globalThis.performance.now === "function"
  ) {
    return globalThis.performance.now();
  }

  return Date.now();
}
