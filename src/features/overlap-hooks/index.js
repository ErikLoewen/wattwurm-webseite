if (typeof document !== "undefined" && import.meta.env?.SSR !== true) {
  import("./overlap-hooks.css");
}

import {
  initOverlapDiagnostics
} from "./scripts/overlapDiagnostics.js";
import {
  hasRequiredOverlapDependencies
} from "./scripts/overlapDependencies.js";
import {
  initOverlapHookRegistry
} from "./scripts/overlapHookRegistry.js";
import {
  createManualTargetDescriptor
} from "./scripts/overlapManualTargetDescriptors.js";
import {
  createOverlapDebugSnapshot
} from "./scripts/overlapDebugSnapshot.js";
import {
  initOverlapRelations
} from "./scripts/overlapRelations.js";
import {
  initOverlapRefresh
} from "./scripts/overlapRefresh.js";
import {
  syncOverlapDiscovery
} from "./scripts/overlapRefreshSync.js";
import {
  createEmptyRefreshResult,
  createSafeOverlapHooksApi
} from "./scripts/overlapSafeApi.js";
import {
  initOverlapSpatialItems
} from "./scripts/overlapSpatialItems.js";

export function initOverlapHooks({
  spatial,
  root,
  window,
  document
} = {}) {
  const diagnostics = initOverlapDiagnostics();
  const registry = initOverlapHookRegistry({
    diagnostics
  });

  if (!hasRequiredOverlapDependencies({
    spatial,
    root
  })) {
    return createSafeOverlapHooksApi({
      diagnostics,
      registry
    });
  }

  let destroying = false;
  let destroyed = false;
  const spatialItems = initOverlapSpatialItems({
    spatial,
    diagnostics
  });
  const refreshController = initOverlapRefresh({
    spatial,
    spatialItems,
    root,
    window,
    document,
    refreshNow
  });
  const relations = initOverlapRelations({
    spatial,
    registry,
    diagnostics,
    scheduling: refreshController
  });

  function registerHook(hookDef) {
    ensureActive();
    registry.registerHook(hookDef);

    return function unregister() {
      unregisterHook(hookDef?.id);
    };
  }

  function unregisterHook(id) {
    if (isInactive()) {
      return false;
    }

    return relations.unregisterHook(id);
  }

  function registerTarget(targetDef = {}) {
    ensureActive();

    const descriptor = createManualTargetDescriptor({
      ...targetDef,
      diagnostics
    });
    const targetHandle = spatialItems.registerManualTarget(descriptor);

    return {
      id: targetHandle.id,
      itemId: targetHandle.itemId,
      update() {
        if (isInactive()) {
          return null;
        }

        return targetHandle.update();
      },
      unregister() {
        return unregisterTarget(targetHandle.id);
      }
    };
  }

  function unregisterTarget(id) {
    if (isInactive()) {
      return false;
    }

    relations.unregisterTarget(id);

    return spatialItems.unregisterTarget(id);
  }

  function refresh() {
    if (isInactive()) {
      return createEmptyRefreshResult();
    }

    return refreshController.refresh();
  }

  function refreshNow() {
    return syncOverlapDiscovery({
      root,
      diagnostics,
      spatialItems,
      relations
    });
  }

  function scheduleUpdate(options) {
    if (isInactive()) {
      return null;
    }

    return refreshController.scheduleUpdate(options);
  }

  function getDiagnostics() {
    return diagnostics.getSnapshot();
  }

  function getDebugSnapshot() {
    if (isInactive()) {
      return createOverlapDebugSnapshot({
        diagnostics,
        registry
      });
    }

    return createOverlapDebugSnapshot({
      spatialItems,
      relations,
      registry,
      diagnostics
    });
  }

  function destroy() {
    if (destroyed || destroying) {
      return;
    }

    destroying = true;
    refreshController.beginDestroy();
    relations.destroy();
    refreshController.unsubscribeSpatial();
    spatialItems.destroy();
    refreshController.destroy();
    registry.clear();
    diagnostics.clear();
    destroyed = true;
    destroying = false;
  }

  function ensureActive() {
    if (isInactive()) {
      throw new Error("overlap-hooks is destroyed.");
    }
  }

  function isInactive() {
    return destroyed || destroying;
  }

  refreshController.refresh();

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
}
