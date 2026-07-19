export function createSpatialMetrics() {
  let metrics = makeInitialMetrics();
  const listeners = new Set();

  return {
    getMetrics,
    resetMetrics,
    subscribe,
    destroy,
    recordFlush,
    recordInvalidRect,
    recordPairCheck,
    recordRectRead,
    recordRelation,
    recordRuleCheck,
    recordScheduledFlush
  };

  function getMetrics() {
    return cloneMetrics(metrics);
  }

  function resetMetrics() {
    metrics = makeInitialMetrics();
    emit();

    return getMetrics();
  }

  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("Spatial metrics listener must be a function.");
    }

    listeners.add(listener);

    return function unsubscribe() {
      listeners.delete(listener);
    };
  }

  function destroy() {
    listeners.clear();
  }

  function recordScheduledFlush() {
    metrics.scheduledFlushCount += 1;
    touch();
  }

  function recordFlush({
    dirtyItemIds = [],
    durationMs = 0
  } = {}) {
    const nextDirtyItemIds = normalizeIds(dirtyItemIds);

    metrics.flushCount += 1;
    metrics.lastFlushDurationMs = normalizeDuration(durationMs);
    metrics.lastDirtyItemCount = nextDirtyItemIds.length;
    metrics.lastDirtyItemIds = nextDirtyItemIds;
    touch();
    emit();
  }

  function recordRectRead(count = 1) {
    metrics.rectReadCount += normalizeCount(count);
    touch();
  }

  function recordInvalidRect(count = 1) {
    metrics.invalidRectCount += normalizeCount(count);
    touch();
  }

  function recordRuleCheck(count = 1) {
    metrics.ruleCheckCount += normalizeCount(count);
    touch();
  }

  function recordPairCheck(count = 1) {
    metrics.pairCheckCount += normalizeCount(count);
    touch();
  }

  function recordRelation(type) {
    if (type === "relation-enter") {
      metrics.relationEnterCount += 1;
      touch();
      return;
    }

    if (type === "relation-update") {
      metrics.relationUpdateCount += 1;
      touch();
      return;
    }

    if (type === "relation-leave") {
      metrics.relationLeaveCount += 1;
      touch();
    }
  }

  function touch() {
    metrics.lastUpdatedAt = Date.now();
  }

  function emit() {
    const snapshot = getMetrics();

    listeners.forEach((listener) => {
      listener(snapshot);
    });
  }
}

function makeInitialMetrics() {
  return {
    flushCount: 0,
    scheduledFlushCount: 0,
    lastFlushDurationMs: 0,
    lastDirtyItemCount: 0,
    lastDirtyItemIds: [],
    rectReadCount: 0,
    invalidRectCount: 0,
    ruleCheckCount: 0,
    pairCheckCount: 0,
    relationEnterCount: 0,
    relationUpdateCount: 0,
    relationLeaveCount: 0,
    lastUpdatedAt: 0
  };
}

function cloneMetrics(metrics) {
  return {
    ...metrics,
    lastDirtyItemIds: [...metrics.lastDirtyItemIds]
  };
}

function normalizeIds(ids) {
  if (!Array.isArray(ids)) {
    return [];
  }

  return ids.filter((id) => {
    return typeof id === "string" && id.trim();
  });
}

function normalizeCount(count) {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }

  return Math.floor(count);
}

function normalizeDuration(durationMs) {
  if (!Number.isFinite(durationMs) || durationMs < 0) {
    return 0;
  }

  return durationMs;
}
