export function initTextFlowDiagnostics() {
  const state = createEmptyDiagnosticsState();

  return {
    add(diagnostic) {
      state.warnings.push({
        ...diagnostic
      });
    },

    setDiscovery({
      containerIds = [],
      sourceSignatures = {},
      typographySignatures = {},
      unsupportedContent = {}
    } = {}) {
      state.discoveredContainerIds = [...containerIds];
      state.sourceSignatures = {
        ...sourceSignatures
      };
      state.typographySignatures = {
        ...typographySignatures
      };
      state.unsupportedContent = {
        ...unsupportedContent
      };
    },

    setPreparation({
      preparationCount = 0,
      preparationInvalidationReason = null
    } = {}) {
      state.preparationCount = preparationCount;
      state.preparationInvalidationReason = preparationInvalidationReason;
    },

    setSpatial({
      activeContainerIds = [],
      activeObstacleIds = [],
      activePairCount = 0,
      lastSpatialRevision = 0,
      lastLayoutReason = null,
      rectangleConversions = {},
      routingCount = 0,
      renderCount = 0
    } = {}) {
      state.activeContainerIds = [...activeContainerIds];
      state.activeObstacleIds = [...activeObstacleIds];
      state.activePairCount = activePairCount;
      state.lastSpatialRevision = lastSpatialRevision;
      state.lastLayoutReason = lastLayoutReason;
      state.rectangleConversions = cloneRectangleConversions(rectangleConversions);
      state.routingCount = routingCount;
      state.renderCount = renderCount;
    },

    setContainerDiagnostics(containerDiagnostics = []) {
      state.containers = containerDiagnostics.map(cloneContainerDiagnostic);
    },

    getSnapshot() {
      return cloneDiagnosticsState(state);
    },

    clear() {
      Object.assign(state, createEmptyDiagnosticsState());
    }
  };
}

function createEmptyDiagnosticsState() {
  return {
    warnings: [],
    discoveredContainerIds: [],
    sourceSignatures: {},
    typographySignatures: {},
    preparationCount: 0,
    preparationInvalidationReason: null,
    unsupportedContent: {},
    activeContainerIds: [],
    activeObstacleIds: [],
    activePairCount: 0,
    lastSpatialRevision: 0,
    lastLayoutReason: null,
    rectangleConversions: {},
    routingCount: 0,
    renderCount: 0,
    containers: []
  };
}

function cloneDiagnosticsState(state) {
  return {
    warnings: state.warnings.map((diagnostic) => {
      return {
        ...diagnostic
      };
    }),
    discoveredContainerIds: [...state.discoveredContainerIds],
    sourceSignatures: {
      ...state.sourceSignatures
    },
    typographySignatures: {
      ...state.typographySignatures
    },
    preparationCount: state.preparationCount,
    preparationInvalidationReason: state.preparationInvalidationReason,
    unsupportedContent: {
      ...state.unsupportedContent
    },
    activeContainerIds: [...state.activeContainerIds],
    activeObstacleIds: [...state.activeObstacleIds],
    activePairCount: state.activePairCount,
    lastSpatialRevision: state.lastSpatialRevision,
    lastLayoutReason: state.lastLayoutReason,
    rectangleConversions: cloneRectangleConversions(state.rectangleConversions),
    routingCount: state.routingCount,
    renderCount: state.renderCount,
    containers: state.containers.map(cloneContainerDiagnostic)
  };
}

function cloneRectangleConversions(rectangleConversions = {}) {
  return Object.fromEntries(Object.entries(rectangleConversions).map(([key, rect]) => {
    return [
      key,
      rect && typeof rect === "object" ? {
        ...rect
      } : null
    ];
  }));
}

function cloneContainerDiagnostic(container = {}) {
  return {
    ...container,
    containerRect: cloneRect(container.containerRect),
    localSize: cloneRect(container.localSize),
    activeObstacleIds: [...(container.activeObstacleIds || [])],
    safetyDistances: {
      ...(container.safetyDistances || {})
    },
    localObstacleRectangles: cloneRectangleConversions(container.localObstacleRectangles),
    blockedIntervalsByLineBand: (container.blockedIntervalsByLineBand || []).map((band) => {
      return {
        ...band,
        blockedIntervals: (band.blockedIntervals || []).map((interval) => {
          return {
            ...interval
          };
        })
      };
    }),
    selectedFreeSlots: (container.selectedFreeSlots || []).map((slot) => {
      return {
        ...slot
      };
    }),
    warnings: (container.warnings || []).map((warning) => {
      return {
        ...warning
      };
    })
  };
}

function cloneRect(rect) {
  return rect && typeof rect === "object" ? {
    ...rect
  } : null;
}
