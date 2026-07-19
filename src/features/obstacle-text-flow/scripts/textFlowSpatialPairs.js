import {
  convertViewportRectToContainerLocal,
  expandRect,
  normalizeRect,
  rectSignature,
  rectsOverlap
} from "./coordinateSpace.js";

export function initTextFlowSpatialPairs() {
  let activePairsByKey = new Map();

  return {
    update,
    getSnapshot,
    clear
  };

  function update({
    containers = [],
    obstacles = [],
    getContainerSnapshot,
    getObstacleSnapshot
  } = {}) {
    const nextPairsByKey = new Map();
    const rectangleConversions = {};

    containers.forEach((container) => {
      const containerSnapshot = getContainerSnapshot?.(container.id);
      const containerRect = normalizeRect(containerSnapshot?.rect);

      if (!containerRect) {
        return;
      }

      obstacles.forEach((obstacle) => {
        if (!doGroupsMatch(container, obstacle)) {
          return;
        }

        const obstacleSnapshot = getObstacleSnapshot?.(obstacle.id);
        const obstacleRect = normalizeRect(obstacleSnapshot?.rect);
        const paddedObstacleRect = expandRect(obstacleRect, getPairPadding({
          container,
          obstacle
        }));

        if (!paddedObstacleRect || !rectsOverlap(containerRect, paddedObstacleRect)) {
          return;
        }

        const key = getPairKey(container.id, obstacle.id);
        const localRect = convertViewportRectToContainerLocal({
          containerRect,
          rect: paddedObstacleRect
        });
        const signature = [
          rectSignature(containerRect),
          rectSignature(paddedObstacleRect),
          rectSignature(localRect)
        ].join("|");

        nextPairsByKey.set(key, {
          key,
          containerId: container.id,
          obstacleId: obstacle.id,
          containerRect,
          obstacleRect: paddedObstacleRect,
          localRect,
          signature
        });
        rectangleConversions[key] = cloneRect(localRect);
      });
    });

    const changes = getPairChanges({
      previousPairsByKey: activePairsByKey,
      nextPairsByKey
    });

    activePairsByKey = nextPairsByKey;

    return {
      changed: Boolean(changes.length),
      changes,
      activePairCount: activePairsByKey.size,
      rectangleConversions
    };
  }

  function getSnapshot() {
    const rectangleConversions = {};

    activePairsByKey.forEach((pair, key) => {
      rectangleConversions[key] = cloneRect(pair.localRect);
    });

    return {
      activePairCount: activePairsByKey.size,
        activePairs: Array.from(activePairsByKey.values()).map((pair) => {
          return {
            key: pair.key,
            containerId: pair.containerId,
            obstacleId: pair.obstacleId,
            obstacleRect: cloneRect(pair.obstacleRect),
            localRect: cloneRect(pair.localRect)
          };
        }),
      rectangleConversions
    };
  }

  function clear() {
    activePairsByKey = new Map();
  }
}

function getPairChanges({
  previousPairsByKey,
  nextPairsByKey
}) {
  const changes = [];

  nextPairsByKey.forEach((nextPair, key) => {
    const previousPair = previousPairsByKey.get(key);

    if (!previousPair) {
      changes.push(createPairChange("enter", nextPair));
      return;
    }

    if (previousPair.signature !== nextPair.signature) {
      changes.push(createPairChange("update", nextPair));
    }
  });

  previousPairsByKey.forEach((previousPair, key) => {
    if (!nextPairsByKey.has(key)) {
      changes.push(createPairChange("leave", previousPair));
    }
  });

  return changes;
}

function createPairChange(type, pair) {
  return {
    type,
    key: pair.key,
    containerId: pair.containerId,
    obstacleId: pair.obstacleId,
    localRect: cloneRect(pair.localRect)
  };
}

function doGroupsMatch(container, obstacle) {
  if (!container.groupId || !obstacle.groupId) {
    return true;
  }

  return container.groupId === obstacle.groupId;
}

function getPairPadding({
  container,
  obstacle
}) {
  return Math.max(
    normalizeSafetyDistance(container.safetyDistance),
    normalizeSafetyDistance(obstacle.safetyDistance)
  );
}

function normalizeSafetyDistance(value) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getPairKey(containerId, obstacleId) {
  return `${containerId}::${obstacleId}`;
}

function cloneRect(rect) {
  const normalizedRect = normalizeRect(rect);

  return normalizedRect ? {
    ...normalizedRect
  } : null;
}
