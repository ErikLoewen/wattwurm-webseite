import {
  OVERLAP_OWNER
} from "./utils/overlapSpatialIds.js";

export function getScheduledOverlapItemIds({
  itemIds,
  sourceIds,
  targetIds,
  scheduleAll = false,
  sourcesById,
  targetsById
}) {
  const ids = new Set();

  normalizeIds(itemIds).forEach((id) => {
    if (getAllOwnedItemIds({
      sourcesById,
      targetsById
    }).includes(id)) {
      ids.add(id);
    }
  });
  addSourceIds({
    ids,
    sourceIds,
    sourcesById
  });
  addTargetIds({
    ids,
    targetIds,
    targetsById
  });

  if (ids.size) {
    return [...ids];
  }

  if (scheduleAll) {
    return getAllOwnedItemIds({
      sourcesById,
      targetsById
    });
  }

  return [];
}

export function getAllOwnedItemIds({
  sourcesById,
  targetsById
}) {
  return [
    ...Array.from(sourcesById.values()).map(getRecordItemId),
    ...Array.from(targetsById.values()).map(getRecordItemId)
  ];
}

export function getOwnedItemIdsForExternalItems({
  items = [],
  sourcesById,
  targetsById
}) {
  const ids = new Set();

  normalizeItems(items).forEach((item) => {
    if (item?.meta?.owner === OVERLAP_OWNER || !item.element) {
      return;
    }

    getRecordsByElement({
      element: item.element,
      sourcesById,
      targetsById
    }).forEach((record) => {
      ids.add(record.itemDef.id);
    });
  });

  return [...ids];
}

function addSourceIds({
  ids,
  sourceIds,
  sourcesById
}) {
  normalizeIds(sourceIds).forEach((sourceId) => {
    const record = sourcesById.get(sourceId);

    if (record) {
      ids.add(record.itemDef.id);
    }
  });
}

function addTargetIds({
  ids,
  targetIds,
  targetsById
}) {
  normalizeIds(targetIds).forEach((targetId) => {
    const record = targetsById.get(targetId);

    if (record) {
      ids.add(record.itemDef.id);
    }
  });
}

function getRecordsByElement({
  element,
  sourcesById,
  targetsById
}) {
  return [
    ...Array.from(sourcesById.values()),
    ...Array.from(targetsById.values())
  ].filter((record) => {
    return record.itemDef.element === element;
  });
}

function getRecordItemId(record) {
  return record.itemDef.id;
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

function normalizeItems(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.filter((item) => {
    return Boolean(item && typeof item.id === "string");
  });
}
