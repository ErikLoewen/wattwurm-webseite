const MAX_RELATION_EVENTS = 20;

export function createSpatialDebugState({
  getMetrics,
  getSnapshotById,
  listItemIds
}) {
  const activeOverlapPairsByKey = new Map();
  const recentRelationEvents = [];

  let lastDirtyRoles = [];
  let lastInvalidRectIds = [];

  return {
    handleEvent,
    recordFlush,
    getSnapshot,
    destroy
  };

  function handleEvent(event) {
    if (!event?.type?.startsWith("relation-")) {
      return;
    }

    const relationEvent = summarizeRelationEvent(event);
    const relationKey = makeRelationKey(relationEvent);

    recentRelationEvents.push(relationEvent);

    if (recentRelationEvents.length > MAX_RELATION_EVENTS) {
      recentRelationEvents.splice(
        0,
        recentRelationEvents.length - MAX_RELATION_EVENTS
      );
    }

    if (relationEvent.type === "relation-leave") {
      activeOverlapPairsByKey.delete(relationKey);
      return;
    }

    activeOverlapPairsByKey.set(relationKey, {
      ruleId: relationEvent.ruleId,
      sourceId: relationEvent.sourceId,
      targetId: relationEvent.targetId,
      overlapRect: cloneRectSummary(relationEvent.overlapRect)
    });
  }

  function recordFlush({
    dirtyIds = [],
    items = []
  } = {}) {
    lastDirtyRoles = collectDirtyRoles(dirtyIds, getSnapshotById);
    lastInvalidRectIds = items.filter((item) => {
      return Boolean(item?.enabled && !item.rect);
    }).map((item) => {
      return item.id;
    });
  }

  function getSnapshot() {
    const itemIds = listItemIds();
    const items = itemIds.map((id) => {
      return summarizeItem(getSnapshotById(id));
    }).filter(Boolean);

    return {
      items,
      metrics: cloneMetrics(getMetrics?.()),
      lastDirtyRoles: [...lastDirtyRoles],
      lastInvalidRectIds: [...lastInvalidRectIds],
      lastRelationEvents: recentRelationEvents.map(cloneRelationEvent),
      overlapPairs: Array.from(activeOverlapPairsByKey.values()).slice(-MAX_RELATION_EVENTS).map((pair) => {
        return cloneOverlapPair(pair);
      })
    };
  }

  function destroy() {
    activeOverlapPairsByKey.clear();
    recentRelationEvents.length = 0;
    lastDirtyRoles = [];
    lastInvalidRectIds = [];
  }
}

function summarizeItem(item) {
  if (!item) {
    return null;
  }

  return {
    id: item.id,
    roles: [...item.roles],
    enabled: item.enabled,
    hasRect: Boolean(item.rect),
    rect: cloneRectSummary(item.rect),
    meta: cloneDebugMeta(item.meta)
  };
}

function summarizeRelationEvent(event) {
  return {
    type: event.type,
    ruleId: event.ruleId,
    sourceId: event.sourceId,
    targetId: event.targetId,
    overlapRect: cloneRectSummary(event.overlapRect)
  };
}

function collectDirtyRoles(dirtyIds, getSnapshotById) {
  const nextRoles = new Set();

  dirtyIds.forEach((id) => {
    const item = getSnapshotById(id);

    item?.roles?.forEach((role) => {
      nextRoles.add(role);
    });
  });

  return [...nextRoles].sort();
}

function cloneMetrics(metrics) {
  if (!metrics || typeof metrics !== "object") {
    return null;
  }

  return {
    ...metrics,
    lastDirtyItemIds: Array.isArray(metrics.lastDirtyItemIds)
      ? [...metrics.lastDirtyItemIds]
      : []
  };
}

function cloneRectSummary(rect) {
  if (!rect) {
    return null;
  }

  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height
  };
}

function cloneRelationEvent(event) {
  return {
    type: event.type,
    ruleId: event.ruleId,
    sourceId: event.sourceId,
    targetId: event.targetId,
    overlapRect: cloneRectSummary(event.overlapRect)
  };
}

function cloneOverlapPair(pair) {
  return {
    ruleId: pair.ruleId,
    sourceId: pair.sourceId,
    targetId: pair.targetId,
    overlapRect: cloneRectSummary(pair.overlapRect)
  };
}

function cloneDebugMeta(meta, depth = 0) {
  if (meta == null) {
    return null;
  }

  if (
    typeof meta === "string" ||
    typeof meta === "number" ||
    typeof meta === "boolean"
  ) {
    return meta;
  }

  if (typeof meta === "function") {
    return undefined;
  }

  if (isDomLike(meta)) {
    return undefined;
  }

  if (Array.isArray(meta)) {
    return meta.slice(0, 10).map((value) => {
      return cloneDebugMeta(value, depth + 1);
    }).filter((value) => {
      return value !== undefined;
    });
  }

  if (typeof meta !== "object" || depth > 1) {
    return undefined;
  }

  return Object.entries(meta).reduce((result, [key, value]) => {
    const nextValue = cloneDebugMeta(value, depth + 1);

    if (nextValue === undefined) {
      return result;
    }

    result[key] = nextValue;
    return result;
  }, {});
}

function isDomLike(value) {
  return Boolean(
    value &&
    typeof value === "object" &&
    (
      typeof value.nodeType === "number" ||
      typeof value.getBoundingClientRect === "function"
    )
  );
}

function makeRelationKey(relationEvent) {
  return [
    relationEvent.ruleId,
    relationEvent.sourceId,
    relationEvent.targetId
  ].join("::");
}
