export function createSpatialScheduler({
  onFlush,
  requestAnimationFrame,
  cancelAnimationFrame,
  metrics
}) {
  let frameId = null;
  let updateAll = false;
  let dirtyIds = new Set();
  let reasons = new Set();

  function scheduleUpdate(options = {}) {
    if (options.reason) {
      reasons.add(options.reason);
    }

    if (!("ids" in options) || options.ids == null) {
      updateAll = true;
    } else {
      normalizeIds(options.ids).forEach((id) => {
        dirtyIds.add(id);
      });
    }

    if (frameId !== null) {
      return frameId;
    }

    metrics?.recordScheduledFlush?.();
    frameId = requestAnimationFrame(() => {
      frameId = null;
      flushNow();
    });

    return frameId;
  }

  function flush() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    return flushNow();
  }

  function destroy() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }

    updateAll = false;
    dirtyIds.clear();
    reasons.clear();
  }

  return {
    scheduleUpdate,
    flush,
    destroy
  };

  function flushNow() {
    if (!updateAll && dirtyIds.size === 0) {
      return null;
    }

    const payload = {
      ids: [...dirtyIds],
      updateAll,
      reasons: [...reasons]
    };

    updateAll = false;
    dirtyIds.clear();
    reasons.clear();

    return onFlush(payload);
  }
}

function normalizeIds(ids) {
  if (typeof ids === "string" && ids.trim()) {
    return [ids];
  }

  if (!Array.isArray(ids)) {
    return [];
  }

  return ids.filter((id) => {
    return typeof id === "string" && id.trim();
  });
}
