import {
  createOverlapDebugSnapshot
} from "./overlapDebugSnapshot.js";

export function createSafeOverlapHooksApi({
  diagnostics,
  registry
}) {
  let destroyed = false;

  return {
    registerHook,
    unregisterHook,
    registerTarget,
    unregisterTarget,
    refresh,
    scheduleUpdate,
    getDiagnostics,
    getDebugSnapshot,
    destroy
  };

  function registerHook(hookDef) {
    ensureActive();

    return registry.registerHook(hookDef);
  }

  function unregisterHook(id) {
    if (destroyed) {
      return false;
    }

    return registry.unregisterHook(id);
  }

  function registerTarget() {
    ensureActive();

    throw new Error("overlap-hooks registerTarget requires Spatial dependencies.");
  }

  function unregisterTarget() {
    return false;
  }

  function refresh() {
    return createEmptyRefreshResult();
  }

  function scheduleUpdate() {
    return null;
  }

  function getDiagnostics() {
    return diagnostics.getSnapshot();
  }

  function getDebugSnapshot() {
    return createOverlapDebugSnapshot({
      diagnostics,
      registry
    });
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    destroyed = true;
    registry.clear();
    diagnostics.clear();
  }

  function ensureActive() {
    if (destroyed) {
      throw new Error("overlap-hooks is destroyed.");
    }
  }
}

export function createEmptyRefreshResult() {
  return {
    sources: [],
    targets: [],
    changedItemIds: []
  };
}
