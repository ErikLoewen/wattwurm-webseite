import {
  normalizeRect
} from "./coordinateSpace.js";

export function createTextFlowDebugSnapshot({
  containersById = new Map(),
  obstaclesById = new Map(),
  sourcesByContainerId = new Map(),
  typographyByContainerId = new Map(),
  preparedByContainerId = new Map(),
  diagnosticsSnapshot = {},
  pairSnapshot = {},
  spatialItems,
  renderer,
  lastInvalidationReason = null,
  lastRenderReason = null,
  routingCount = 0
} = {}) {
  const containers = Array.from(containersById.values()).map((container) => {
    const containerRect = cloneRect(spatialItems.getContainerSnapshot(container.id)?.rect);
    const activePairs = getActivePairsForContainer(pairSnapshot, container.id);
    const localObstacleRectangles = Object.fromEntries(activePairs.map((pair) => {
      return [pair.obstacleId, cloneRect(pair.localRect)];
    }));
    const safetyDistances = createSafetyDistances({
      container,
      obstaclesById,
      activePairs
    });
    const blockedIntervalsByLineBand = createBlockedIntervals({
      containerRect,
      activePairs
    });

    return {
      containerId: container.id,
      sourceId: container.source.id,
      containerRect,
      localSize: containerRect ? {
        width: containerRect.width,
        height: containerRect.height
      } : null,
      typographySignature: typographyByContainerId.get(container.id)?.signature || "",
      preparationRevision: preparedByContainerId.get(container.id)?.preparationRevision || 0,
      activeObstacleCount: activePairs.length,
      activeObstacleIds: activePairs.map((pair) => {
        return pair.obstacleId;
      }),
      safetyDistances,
      localObstacleRectangles,
      blockedIntervalsByLineBand,
      selectedFreeSlots: createSelectedFreeSlots({
        containerRect,
        blockedIntervalsByLineBand
      }),
      generatedOutputCount: renderer.getContainerOutputCount(container.id),
      routingIterationCount: routingCount,
      lastInvalidationReason,
      lastRenderReason,
      warnings: getWarningsForContainer({
        container,
        diagnosticsSnapshot,
        sourceSnapshot: sourcesByContainerId.get(container.id)
      })
    };
  });

  return {
    containers,
    warnings: [...(diagnosticsSnapshot.warnings || [])]
  };
}

function getActivePairsForContainer(pairSnapshot, containerId) {
  return (pairSnapshot.activePairs || []).filter((pair) => {
    return pair.containerId === containerId;
  });
}

function createSafetyDistances({
  container,
  obstaclesById,
  activePairs
}) {
  return {
    container: container.safetyDistance,
    obstacles: Object.fromEntries(activePairs.map((pair) => {
      return [
        pair.obstacleId,
        obstaclesById.get(pair.obstacleId)?.safetyDistance || 0
      ];
    }))
  };
}

function createBlockedIntervals({
  containerRect,
  activePairs
}) {
  const normalizedContainerRect = normalizeRect(containerRect);

  if (!normalizedContainerRect) {
    return [];
  }

  return activePairs.map((pair) => {
    const localRect = normalizeRect(pair.localRect);

    if (!localRect) {
      return null;
    }

    const top = clamp(localRect.top, 0, normalizedContainerRect.height);
    const bottom = clamp(localRect.bottom, 0, normalizedContainerRect.height);

    if (bottom <= top) {
      return null;
    }

    return {
      top,
      bottom,
      blockedIntervals: [
        {
          obstacleId: pair.obstacleId,
          start: clamp(localRect.left, 0, normalizedContainerRect.width),
          end: clamp(localRect.right, 0, normalizedContainerRect.width)
        }
      ]
    };
  }).filter(Boolean);
}

function createSelectedFreeSlots({
  containerRect,
  blockedIntervalsByLineBand
}) {
  const normalizedContainerRect = normalizeRect(containerRect);

  if (!normalizedContainerRect) {
    return [];
  }

  return blockedIntervalsByLineBand.map((band) => {
    const intervals = band.blockedIntervals || [];
    const freeSlots = subtractBlockedIntervals({
      width: normalizedContainerRect.width,
      intervals
    });
    const selectedSlot = pickWidestSlot(freeSlots);

    return selectedSlot ? {
      top: band.top,
      bottom: band.bottom,
      ...selectedSlot
    } : null;
  }).filter(Boolean);
}

function subtractBlockedIntervals({
  width,
  intervals
}) {
  const normalizedIntervals = intervals.map((interval) => {
    return {
      start: clamp(interval.start, 0, width),
      end: clamp(interval.end, 0, width)
    };
  }).filter((interval) => {
    return interval.end > interval.start;
  }).sort((first, second) => {
    return first.start - second.start;
  });
  const slots = [];
  let cursor = 0;

  normalizedIntervals.forEach((interval) => {
    if (interval.start > cursor) {
      slots.push({
        start: cursor,
        end: interval.start,
        width: interval.start - cursor
      });
    }

    cursor = Math.max(cursor, interval.end);
  });

  if (cursor < width) {
    slots.push({
      start: cursor,
      end: width,
      width: width - cursor
    });
  }

  return slots;
}

function pickWidestSlot(slots = []) {
  return [...slots].sort((first, second) => {
    return second.width - first.width;
  })[0] || null;
}

function getWarningsForContainer({
  container,
  diagnosticsSnapshot,
  sourceSnapshot
}) {
  const warnings = (diagnosticsSnapshot.warnings || []).filter((warning) => {
    return (
      warning.containerId === container.id ||
      warning.id === container.id ||
      warning.id === container.source.id
    );
  });
  const unsupported = diagnosticsSnapshot.unsupportedContent?.[container.id]?.unsupported || [];

  return warnings.concat(unsupported.map((entry) => {
    return {
      type: "unsupported-source-markup",
      containerId: container.id,
      sourceId: container.source.id,
      tagName: entry.tagName,
      reason: entry.reason,
      sourceSignature: sourceSnapshot?.signature || ""
    };
  }));
}

function cloneRect(rect) {
  const normalizedRect = normalizeRect(rect);

  return normalizedRect ? {
    ...normalizedRect
  } : null;
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}
