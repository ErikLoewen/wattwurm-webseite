import {
  initTextFlowCleanup
} from "./textFlowCleanup.js";
import {
  extractCanonicalContent
} from "./canonicalContent.js";
import {
  createTextFlowDebugSnapshot
} from "./textFlowDebugSnapshot.js";
import {
  initTextFlowDebugRenderer
} from "./textFlowDebugRenderer.js";
import {
  initPreparedTextCache
} from "./preparedTextCache.js";
import {
  discoverTextFlowDom
} from "./textFlowDomDiscovery.js";
import {
  initTextFlowFontReadiness
} from "./textFlowFontReadiness.js";
import {
  initTextFlowInvalidationScheduler
} from "./textFlowInvalidationScheduler.js";
import {
  createObstacleAwareTextLayout
} from "./textFlowLineRouter.js";
import {
  initTextFlowObservers
} from "./textFlowObservers.js";
import {
  rectSignature
} from "./coordinateSpace.js";
import {
  initTextFlowRenderer
} from "./textFlowRenderer.js";
import {
  initTextFlowResizeObserver
} from "./textFlowResizeObserver.js";
import {
  initTextFlowSpatialItems
} from "./textFlowSpatialItems.js";
import {
  initTextFlowSpatialPairs
} from "./textFlowSpatialPairs.js";
import {
  createTypographySnapshot
} from "./typographySnapshot.js";

export function initObstacleTextFlowController({
  root,
  spatial,
  window,
  document,
  diagnostics,
  pretextAdapter
} = {}) {
  let destroyed = false;
  const cleanup = initTextFlowCleanup();
  const preparedTextCache = initPreparedTextCache({
    pretextAdapter
  });
  const renderer = initTextFlowRenderer({
    document,
    window
  });
  const debugRenderer = initTextFlowDebugRenderer({
    document
  });
  const spatialItems = initTextFlowSpatialItems({
    spatial
  });
  const spatialPairs = initTextFlowSpatialPairs();
  const state = {
    root,
    spatial,
    window,
    document,
    containersById: new Map(),
    obstaclesById: new Map(),
    sourcesByContainerId: new Map(),
    typographyByContainerId: new Map(),
    preparedByContainerId: new Map(),
    spatialRevision: 0,
    lastLayoutReason: null,
    rectangleConversions: {},
    routingSignature: "",
    renderSignature: "",
    routingCount: 0,
    renderCount: 0,
    lastInvalidationReason: null,
    lastRenderReason: null
  };
  const invalidationScheduler = initTextFlowInvalidationScheduler({
    window,
    onFlush({ reason }) {
      refresh({
        reason
      });
    }
  });
  const resizeObserver = initTextFlowResizeObserver({
    window,
    onResize({ itemIds, reason }) {
      if (destroyed) {
        return;
      }

      spatialItems.scheduleItemIds(itemIds, reason);
    }
  });
  const fontReadiness = initTextFlowFontReadiness({
    document,
    onReady({ reason }) {
      scheduleRefresh(reason);
    }
  });
  const observers = initTextFlowObservers({
    root,
    window,
    onMutation({ reason }) {
      scheduleRefresh(reason);
    }
  });
  const unsubscribeSpatial = spatial.subscribe(handleSpatialEvent);
  const unbindViewportListeners = bindViewportListeners();

  cleanup.add(() => {
    observers.destroy();
  });
  cleanup.add(() => {
    invalidationScheduler.destroy();
  });
  cleanup.add(() => {
    resizeObserver.destroy();
  });
  cleanup.add(() => {
    fontReadiness.destroy();
  });
  cleanup.add(() => {
    unsubscribeSpatial();
  });
  cleanup.add(() => {
    unbindViewportListeners();
  });
  cleanup.add(() => {
    spatialItems.destroy();
  });
  cleanup.add(() => {
    renderer.destroy();
  });
  cleanup.add(() => {
    debugRenderer.destroy();
  });

  refresh({
    reason: "initial"
  });

  return {
    refresh,
    scheduleUpdate,
    getDiagnostics,
    getDebugSnapshot,
    renderDebug,
    destroy
  };

  function refresh(options = {}) {
    if (destroyed) {
      return createRefreshResult();
    }

    const reason = options.reason || "refresh";
    const previousContainerIds = Array.from(state.containersById.keys());

    state.lastInvalidationReason = reason;

    if (shouldForcePreparation(reason)) {
      preparedTextCache.invalidate();
    }

    diagnostics.clear();
    state.containersById.clear();
    state.obstaclesById.clear();
    state.sourcesByContainerId.clear();
    state.typographyByContainerId.clear();
    state.preparedByContainerId.clear();

    const discovery = discoverTextFlowDom({
      root,
      diagnostics
    });
    const sourceSignatures = {};
    const typographySignatures = {};
    const unsupportedContent = {};

    discovery.containers.forEach((container) => {
      state.containersById.set(container.id, container);

      const contentSnapshot = extractCanonicalContent({
        sourceElement: container.source.element
      });
      const typographySnapshot = createTypographySnapshot({
        element: container.source.element,
        window,
        document
      });

      state.sourcesByContainerId.set(container.id, contentSnapshot);
      state.typographyByContainerId.set(container.id, typographySnapshot);
      sourceSignatures[container.id] = contentSnapshot.signature;
      typographySignatures[container.id] = typographySnapshot.signature;
      unsupportedContent[container.id] = createUnsupportedContentStatus(contentSnapshot);

      if (!contentSnapshot.supported) {
        return;
      }

      const preparedEntry = preparedTextCache.prepare({
        containerId: container.id,
        contentSnapshot,
        typographySnapshot,
        reason
      });

      state.preparedByContainerId.set(container.id, preparedEntry);
    });

    discovery.obstacles.forEach((obstacle) => {
      state.obstaclesById.set(obstacle.id, obstacle);
    });

    const spatialSync = spatialItems.sync({
      containers: discovery.containers,
      obstacles: discovery.obstacles
    });
    resizeObserver.sync({
      containers: discovery.containers,
      obstacles: discovery.obstacles
    });

    if (spatialSync.changedItemIds.length) {
      spatialItems.scheduleItemIds(
        spatialSync.changedItemIds,
        reason
      );
    }

    clearRemovedContainers(previousContainerIds);
    syncLayoutState({
      reason
    });
    fontReadiness.wait("font-ready");
    syncDiagnostics({
      sourceSignatures,
      typographySignatures,
      unsupportedContent
    });

    return createRefreshResult({
      ...discovery,
      changedItemIds: spatialSync.changedItemIds
    });
  }

  function scheduleUpdate(options = {}) {
    if (destroyed) {
      return null;
    }

    return spatialItems.scheduleAll(options.reason || "obstacle-text-flow-update");
  }

  function getDiagnostics() {
    return diagnostics.getSnapshot();
  }

  function getDebugSnapshot() {
    return {
      destroyed,
      containers: Array.from(state.containersById.keys()),
      obstacles: Array.from(state.obstaclesById.keys()),
      sourceSignatures: getSourceSignatures(),
      typographySignatures: getTypographySignatures(),
      preparedContainers: Array.from(state.preparedByContainerId.keys()),
      generatedOutputCount: renderer.getGeneratedOutputCount(),
      scheduled: invalidationScheduler.getSnapshot().scheduled,
      spatial: {
        ...spatialItems.getSnapshot(),
        ...spatialPairs.getSnapshot(),
        lastSpatialRevision: state.spatialRevision,
        lastLayoutReason: state.lastLayoutReason,
        routingCount: state.routingCount,
        renderCount: state.renderCount
      },
      textFlow: createCurrentTextFlowDebugSnapshot(),
      cleanupCount: cleanup.getCount(),
      pretext: pretextAdapter.getCapabilities()
    };
  }

  function renderDebug(options = {}) {
    if (destroyed) {
      return debugRenderer.render({
        enabled: false
      });
    }

    return debugRenderer.render({
      ...options,
      snapshot: createCurrentTextFlowDebugSnapshot()
    });
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    destroyed = true;
    cleanup.run();
    state.containersById.clear();
    state.obstaclesById.clear();
    state.sourcesByContainerId.clear();
    state.typographyByContainerId.clear();
    state.preparedByContainerId.clear();
    state.spatialRevision = 0;
    state.lastLayoutReason = null;
    state.rectangleConversions = {};
    state.routingCount = 0;
    state.renderCount = 0;
    state.routingSignature = "";
    state.renderSignature = "";
    state.lastInvalidationReason = null;
    state.lastRenderReason = null;
    spatialPairs.clear();
    preparedTextCache.clear();
    diagnostics.clear();
  }

  function handleSpatialEvent(event = {}) {
    if (destroyed || event.type !== "items-updated") {
      return;
    }

    const affectedOwnedItemIds = spatialItems.getOwnedItemIdsForEvent(event);

    if (!affectedOwnedItemIds.length) {
      return;
    }

    const eventIds = new Set(event.ids || []);
    const idsNeedingRefresh = affectedOwnedItemIds.filter((itemId) => {
      return !eventIds.has(itemId);
    });

    if (idsNeedingRefresh.length) {
      spatialItems.scheduleItemIds(
        idsNeedingRefresh,
        getSpatialReason(event) || "obstacle-text-flow-external-spatial-update"
      );
    }

    const ownedUpdated = affectedOwnedItemIds.some((itemId) => {
      return eventIds.has(itemId);
    });

    if (!ownedUpdated) {
      return;
    }

    const reason = getSpatialReason(event) || "spatial-update";

    state.spatialRevision += 1;
    state.lastInvalidationReason = reason;
    syncLayoutState({
      reason
    });
    syncSpatialDiagnostics();
  }

  function scheduleRefresh(reason = "refresh") {
    if (destroyed) {
      return null;
    }

    return invalidationScheduler.schedule(reason);
  }

  function bindViewportListeners() {
    if (typeof window?.addEventListener !== "function") {
      return function unbindViewportListeners() {};
    }

    function handleScroll() {
      scheduleUpdate({
        reason: "viewport-scroll"
      });
    }

    function handleResize() {
      scheduleUpdate({
        reason: "viewport-resize"
      });
    }

    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);

    return function unbindViewportListeners() {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }

  function updateSpatialPairs() {
    const pairUpdate = spatialPairs.update({
      containers: Array.from(state.containersById.values()),
      obstacles: Array.from(state.obstaclesById.values()),
      getContainerSnapshot: spatialItems.getContainerSnapshot,
      getObstacleSnapshot: spatialItems.getObstacleSnapshot
    });

    state.rectangleConversions = pairUpdate.rectangleConversions;

    return pairUpdate;
  }

  function syncLayoutState({
    reason
  } = {}) {
    const pairUpdate = updateSpatialPairs();
    const routingSignature = createRoutingSignature();

    if (routingSignature && routingSignature !== state.routingSignature) {
      state.routingSignature = routingSignature;
      state.routingCount += 1;
      state.lastLayoutReason = getLayoutReason({
        reason,
        changes: pairUpdate.changes
      });
      syncRenderState();
    }

    return pairUpdate;
  }

  function syncRenderState() {
    const renderSignature = createRenderStateSignature();
    const previousRenderSignature = state.renderSignature;
    const didClearUnobstructed = clearUnobstructedContainers();

    if (renderSignature === previousRenderSignature && !didClearUnobstructed) {
      return;
    }

    state.renderSignature = renderSignature;
    renderObstructedContainers();

    if (previousRenderSignature || renderSignature || didClearUnobstructed) {
      state.renderCount += 1;
      state.lastRenderReason = state.lastInvalidationReason || "render";
    }
  }

  function renderObstructedContainers() {
    const pairsByContainerId = groupActivePairsByContainerId();

    pairsByContainerId.forEach((activePairs, containerId) => {
      const container = state.containersById.get(containerId);
      const preparedEntry = state.preparedByContainerId.get(containerId);
      const typographySnapshot = state.typographyByContainerId.get(containerId);
      const containerRect = spatialItems.getContainerSnapshot(containerId)?.rect;
      const layout = createObstacleAwareTextLayout({
        pretextAdapter,
        preparedEntry,
        typographySnapshot,
        containerRect,
        activePairs
      });

      renderer.render({
        containerId,
        containerElement: container.element,
        sourceElement: container.source.element,
        typographySnapshot,
        layout
      });
    });
  }

  function syncDiagnostics({
    sourceSignatures,
    typographySignatures,
    unsupportedContent
  }) {
    const cacheSnapshot = preparedTextCache.getSnapshot();

    diagnostics.setDiscovery({
      containerIds: Array.from(state.containersById.keys()),
      sourceSignatures,
      typographySignatures,
      unsupportedContent
    });
    diagnostics.setPreparation({
      preparationCount: cacheSnapshot.preparationCount,
      preparationInvalidationReason: cacheSnapshot.preparationInvalidationReason
    });
    syncSpatialDiagnostics();
  }

  function syncSpatialDiagnostics() {
    const spatialItemsSnapshot = spatialItems.getSnapshot();
    const pairSnapshot = spatialPairs.getSnapshot();

    diagnostics.setSpatial({
      activeContainerIds: spatialItemsSnapshot.activeContainerIds,
      activeObstacleIds: spatialItemsSnapshot.activeObstacleIds,
      activePairCount: pairSnapshot.activePairCount,
      lastSpatialRevision: state.spatialRevision,
      lastLayoutReason: state.lastLayoutReason,
      rectangleConversions: state.rectangleConversions,
      routingCount: state.routingCount,
      renderCount: state.renderCount
    });
    syncContainerDiagnostics();
  }

  function syncContainerDiagnostics() {
    diagnostics.setContainerDiagnostics(createCurrentTextFlowDebugSnapshot().containers);
  }

  function createCurrentTextFlowDebugSnapshot() {
    return createTextFlowDebugSnapshot({
      containersById: state.containersById,
      obstaclesById: state.obstaclesById,
      sourcesByContainerId: state.sourcesByContainerId,
      typographyByContainerId: state.typographyByContainerId,
      preparedByContainerId: state.preparedByContainerId,
      diagnosticsSnapshot: diagnostics.getSnapshot(),
      pairSnapshot: spatialPairs.getSnapshot(),
      spatialItems,
      renderer,
      lastInvalidationReason: state.lastInvalidationReason,
      lastRenderReason: state.lastRenderReason,
      routingCount: state.routingCount
    });
  }

  function groupActivePairsByContainerId() {
    return spatialPairs.getSnapshot().activePairs.reduce((groups, pair) => {
      const activePairs = groups.get(pair.containerId) || [];

      activePairs.push(pair);
      groups.set(pair.containerId, activePairs);

      return groups;
    }, new Map());
  }

  function clearRemovedContainers(previousContainerIds) {
    previousContainerIds.forEach((containerId) => {
      if (state.containersById.has(containerId)) {
        return;
      }

      const result = renderer.clearContainer(containerId);

      if (result.changed) {
        state.renderCount += 1;
        state.lastRenderReason = state.lastInvalidationReason || "container-removed";
      }
    });
  }

  function clearUnobstructedContainers() {
    const pairSnapshot = spatialPairs.getSnapshot();
    const obstructedContainerIds = new Set(pairSnapshot.activePairs.map((pair) => {
      return pair.containerId;
    }));
    let didClear = false;

    state.containersById.forEach((container, containerId) => {
      if (obstructedContainerIds.has(containerId)) {
        return;
      }

      const result = renderer.clearContainer(containerId);

      if (result.changed) {
        didClear = true;
      }
    });

    return didClear;
  }

  function createRoutingSignature() {
    const containerEntries = Array.from(state.containersById.entries()).map(([containerId, container]) => {
      const rect = rectSignature(spatialItems.getContainerSnapshot(containerId)?.rect);

      return [
        containerId,
        {
          source: state.sourcesByContainerId.get(containerId)?.signature || "",
          typography: state.typographyByContainerId.get(containerId)?.signature || "",
          rect,
          groupId: container.groupId,
          safetyDistance: container.safetyDistance
        }
      ];
    });
    const obstacleEntries = Array.from(state.obstaclesById.entries()).map(([obstacleId, obstacle]) => {
      return [
        obstacleId,
        {
          rect: rectSignature(spatialItems.getObstacleSnapshot(obstacleId)?.rect),
          groupId: obstacle.groupId,
          safetyDistance: obstacle.safetyDistance
        }
      ];
    });
    const pairSnapshot = spatialPairs.getSnapshot();

    if (!containerEntries.length && !obstacleEntries.length) {
      return "";
    }

    if (containerEntries.some(([, container]) => {
      return !container.rect;
    })) {
      return "";
    }

    return JSON.stringify({
      containers: containerEntries,
      obstacles: obstacleEntries,
      activePairs: pairSnapshot.activePairs
    });
  }

  function createRenderStateSignature() {
    const pairSnapshot = spatialPairs.getSnapshot();

    if (!pairSnapshot.activePairs.length) {
      return "";
    }

    return JSON.stringify({
      activePairs: pairSnapshot.activePairs,
      containers: pairSnapshot.activePairs.map((pair) => {
        return {
          containerId: pair.containerId,
          source: state.sourcesByContainerId.get(pair.containerId)?.signature || "",
          typography: state.typographyByContainerId.get(pair.containerId)?.signature || ""
        };
      })
    });
  }

  function createRefreshResult(discovery = {}) {
    return {
      containers: Array.from(state.containersById.keys()),
      obstacles: Array.from(state.obstaclesById.keys()),
      changedItemIds: discovery.changedItemIds || []
    };
  }

  function createUnsupportedContentStatus(contentSnapshot) {
    return {
      supported: contentSnapshot.supported,
      unsupported: contentSnapshot.unsupported.map((entry) => {
        return {
          ...entry
        };
      })
    };
  }

  function getSourceSignatures() {
    return mapValues(state.sourcesByContainerId, (snapshot) => {
      return snapshot.signature;
    });
  }

  function getTypographySignatures() {
    return mapValues(state.typographyByContainerId, (snapshot) => {
      return snapshot.signature;
    });
  }
}

function getSpatialReason(event = {}) {
  if (Array.isArray(event.reasons) && event.reasons.length) {
    return event.reasons.join(",");
  }

  return event.reason || null;
}

function getLayoutReason({
  reason,
  changes = []
} = {}) {
  const changeTypes = changes.map((change) => {
    return change.type;
  }).filter((type, index, list) => {
    return list.indexOf(type) === index;
  });

  if (changeTypes.length) {
    return `${reason || "spatial-update"}:${changeTypes.join("+")}`;
  }

  return reason || "spatial-update";
}

function shouldForcePreparation(reason = "") {
  return String(reason).split(",").includes("font-ready");
}

function mapValues(map, mapper) {
  return Object.fromEntries(Array.from(map.entries()).map(([key, value]) => {
    return [key, mapper(value)];
  }));
}
