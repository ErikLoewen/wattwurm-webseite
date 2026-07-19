export function createSafeObstacleTextFlowApi({
  diagnostics,
  pretextAdapter
}) {
  let destroyed = false;

  return {
    refresh,
    scheduleUpdate,
    getDiagnostics,
    getDebugSnapshot,
    renderDebug,
    destroy
  };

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
    return {
      destroyed,
      containers: [],
      obstacles: [],
      generatedOutputCount: 0,
      scheduled: false,
      textFlow: {
        containers: [],
        warnings: diagnostics.getSnapshot().warnings
      },
      pretext: pretextAdapter.getCapabilities()
    };
  }

  function renderDebug() {
    return {
      changed: false
    };
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    destroyed = true;
    diagnostics.clear();
  }
}

export function createEmptyRefreshResult() {
  return {
    containers: [],
    obstacles: [],
    changedItemIds: []
  };
}
