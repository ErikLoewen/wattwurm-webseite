export function initTextFlowInvalidationScheduler({
  window,
  onFlush
} = {}) {
  let destroyed = false;
  let frameId = null;
  const pendingReasons = new Set();

  return {
    schedule,
    flush,
    cancel,
    destroy,
    getSnapshot
  };

  function schedule(reason = "refresh") {
    if (destroyed) {
      return null;
    }

    pendingReasons.add(reason);

    if (frameId !== null) {
      return frameId;
    }

    frameId = window.requestAnimationFrame(() => {
      flush();
    });

    return frameId;
  }

  function flush() {
    if (destroyed || frameId === null) {
      return null;
    }

    const reasons = Array.from(pendingReasons);
    const reason = mergeReasons(reasons);

    frameId = null;
    pendingReasons.clear();

    onFlush?.({
      reason,
      reasons
    });

    return {
      reason,
      reasons
    };
  }

  function cancel() {
    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
    }

    frameId = null;
    pendingReasons.clear();
  }

  function destroy() {
    destroyed = true;
    cancel();
  }

  function getSnapshot() {
    return {
      scheduled: frameId !== null,
      reasons: Array.from(pendingReasons)
    };
  }
}

function mergeReasons(reasons = []) {
  const normalizedReasons = reasons.filter((reason, index, list) => {
    return typeof reason === "string" && reason && list.indexOf(reason) === index;
  });

  if (!normalizedReasons.length) {
    return "refresh";
  }

  return normalizedReasons.join(",");
}
