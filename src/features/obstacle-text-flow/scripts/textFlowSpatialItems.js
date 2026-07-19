import {
  TEXT_FLOW_CONTAINER_ROLE,
  TEXT_FLOW_OBSTACLE_ROLE,
  TEXT_FLOW_OWNER
} from "./textFlowConstants.js";
import {
  getTextFlowContainerItemId,
  getTextFlowObstacleItemId,
  isTextFlowSpatialItemId
} from "./textFlowSpatialIds.js";

export function initTextFlowSpatialItems({
  spatial
} = {}) {
  const containerRecordsById = new Map();
  const obstacleRecordsById = new Map();

  return {
    sync,
    scheduleAll,
    scheduleItemIds,
    getOwnedItemIds,
    getOwnedItemIdsForEvent,
    getContainerSnapshot,
    getObstacleSnapshot,
    getSnapshot,
    destroy
  };

  function sync({
    containers = [],
    obstacles = []
  } = {}) {
    const changedItemIds = [
      ...syncGroup({
        descriptors: containers,
        recordsById: containerRecordsById,
        role: TEXT_FLOW_CONTAINER_ROLE,
        getItemId: getTextFlowContainerItemId,
        metaKey: "containerId"
      }),
      ...syncGroup({
        descriptors: obstacles,
        recordsById: obstacleRecordsById,
        role: TEXT_FLOW_OBSTACLE_ROLE,
        getItemId: getTextFlowObstacleItemId,
        metaKey: "obstacleId"
      })
    ];

    return {
      changedItemIds
    };
  }

  function syncGroup({
    descriptors,
    recordsById,
    role,
    getItemId,
    metaKey
  }) {
    const nextIds = new Set();
    const changedItemIds = [];

    descriptors.forEach((descriptor) => {
      const itemId = getItemId(descriptor.id);
      const previousRecord = recordsById.get(descriptor.id);
      const itemDef = createItemDefinition({
        descriptor,
        itemId,
        role,
        metaKey
      });

      nextIds.add(descriptor.id);

      if (previousRecord) {
        previousRecord.descriptor = descriptor;
        previousRecord.handle?.update?.(itemDef);
        changedItemIds.push(itemId);
        return;
      }

      const handle = registerOrUpdateItem(itemDef);

      recordsById.set(descriptor.id, {
        descriptor,
        handle,
        itemId
      });
      changedItemIds.push(itemId);
    });

    Array.from(recordsById.entries()).forEach(([descriptorId, record]) => {
      if (nextIds.has(descriptorId)) {
        return;
      }

      unregisterRecord(record);
      recordsById.delete(descriptorId);
      changedItemIds.push(record.itemId);
    });

    return changedItemIds;
  }

  function createItemDefinition({
    descriptor,
    itemId,
    role,
    metaKey
  }) {
    return {
      id: itemId,
      roles: [role],
      element: descriptor.element,
      getRect() {
        return descriptor.element?.getBoundingClientRect?.() || null;
      },
      meta: {
        owner: TEXT_FLOW_OWNER,
        [metaKey]: descriptor.id
      }
    };
  }

  function registerOrUpdateItem(itemDef) {
    if (spatial.getSnapshot(itemDef.id)) {
      spatial.updateItem?.(itemDef.id, itemDef);

      return {
        id: itemDef.id,
        update(patch) {
          return spatial.updateItem?.(itemDef.id, patch) || null;
        },
        unregister() {
          return spatial.unregisterItem(itemDef.id);
        }
      };
    }

    return spatial.registerItem(itemDef);
  }

  function unregisterRecord(record) {
    if (typeof record.handle?.unregister === "function") {
      record.handle.unregister();
      return;
    }

    spatial.unregisterItem(record.itemId);
  }

  function scheduleAll(reason = "obstacle-text-flow-update") {
    return scheduleItemIds(getOwnedItemIds(), reason);
  }

  function scheduleItemIds(itemIds = [], reason = "obstacle-text-flow-update") {
    const ids = normalizeItemIds(itemIds);

    if (!ids.length) {
      return null;
    }

    return spatial.scheduleUpdate({
      ids,
      reason
    });
  }

  function getOwnedItemIds() {
    return [
      ...getRecordItemIds(containerRecordsById),
      ...getRecordItemIds(obstacleRecordsById)
    ];
  }

  function getOwnedItemIdsForEvent(event = {}) {
    return normalizeItemIds([
      ...getOwnedIdsFromEventIds(event.ids),
      ...getOwnedIdsFromEventItems(event.items)
    ]);
  }

  function getOwnedIdsFromEventIds(ids = []) {
    return Array.from(ids).filter(isTextFlowSpatialItemId);
  }

  function getOwnedIdsFromEventItems(items = []) {
    const ids = [];

    Array.from(items).forEach((item) => {
      const itemId = getOwnedItemIdForElement(item?.element);

      if (itemId) {
        ids.push(itemId);
      }
    });

    return ids;
  }

  function getOwnedItemIdForElement(element) {
    if (!element) {
      return null;
    }

    const containerRecord = findRecordByElement(containerRecordsById, element);

    if (containerRecord) {
      return containerRecord.itemId;
    }

    return findRecordByElement(obstacleRecordsById, element)?.itemId || null;
  }

  function getContainerSnapshot(containerId) {
    return spatial.getSnapshot(getTextFlowContainerItemId(containerId));
  }

  function getObstacleSnapshot(obstacleId) {
    return spatial.getSnapshot(getTextFlowObstacleItemId(obstacleId));
  }

  function getSnapshot() {
    return {
      activeContainerIds: Array.from(containerRecordsById.keys()),
      activeObstacleIds: Array.from(obstacleRecordsById.keys()),
      ownedItemIds: getOwnedItemIds()
    };
  }

  function destroy() {
    unregisterRecords(containerRecordsById);
    unregisterRecords(obstacleRecordsById);
  }

  function unregisterRecords(recordsById) {
    Array.from(recordsById.values()).forEach((record) => {
      unregisterRecord(record);
    });

    recordsById.clear();
  }
}

function getRecordItemIds(recordsById) {
  return Array.from(recordsById.values()).map((record) => {
    return record.itemId;
  });
}

function findRecordByElement(recordsById, element) {
  return Array.from(recordsById.values()).find((record) => {
    return record.descriptor.element === element;
  }) || null;
}

function normalizeItemIds(itemIds = []) {
  return Array.from(itemIds).filter((itemId, index, list) => {
    return (
      typeof itemId === "string" &&
      itemId &&
      list.indexOf(itemId) === index
    );
  });
}
