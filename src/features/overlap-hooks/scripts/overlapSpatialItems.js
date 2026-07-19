import {
  createSourceItemDefinition
} from "./overlapSpatialItemDefinitions.js";
import {
  createManualTargetHandle
} from "./overlapManualTargetHandle.js";
import {
  syncSpatialItemGroup,
  unregisterSpatialItemGroup
} from "./overlapSpatialItemGroups.js";
import {
  registerManualTargetItem,
  syncDomTargetItems,
  unregisterTargetItem,
  unregisterTargetItemGroup
} from "./overlapTargetItems.js";
import {
  getAllOwnedItemIds,
  getOwnedItemIdsForExternalItems as getExternalOwnedItemIds,
  getScheduledOverlapItemIds
} from "./overlapSpatialScheduling.js";
import {
  OVERLAP_HITBOX_ROLE,
  OVERLAP_HOOKS_RULE_ID,
  OVERLAP_OWNER,
  OVERLAP_SOURCE_ROLE,
  OVERLAP_TARGET_ROLE
} from "./utils/overlapSpatialIds.js";

export {
  OVERLAP_HOOKS_RULE_ID,
  OVERLAP_HITBOX_ROLE,
  OVERLAP_OWNER,
  OVERLAP_SOURCE_ROLE,
  OVERLAP_TARGET_ROLE,
  getOverlapSourceItemId,
  getOverlapTargetItemId
} from "./utils/overlapSpatialIds.js";

export function initOverlapSpatialItems({
  spatial,
  diagnostics
} = {}) {
  const sourcesById = new Map();
  const targetsById = new Map();
  const ruleRef = spatial.registerRule({
    id: OVERLAP_HOOKS_RULE_ID,
    sourceRole: OVERLAP_SOURCE_ROLE,
    targetRole: OVERLAP_TARGET_ROLE,
    match: "overlap"
  });

  return {
    syncDiscoveredItems,
    registerManualTarget,
    unregisterTarget,
    scheduleUpdate,
    getOwnedItemIds,
    getOwnedItemIdsForExternalItems,
    isOwnedItemId,
    getDebugSnapshot,
    destroy
  };

  function syncDiscoveredItems({
    sources = [],
    targets = []
  } = {}, {
    beforeRemoveSource,
    beforeRemoveTarget
  } = {}) {
    const changedItemIds = [
      ...syncSpatialItemGroup({
        descriptors: sources,
        recordsById: sourcesById,
        getDescriptorId: getSourceDescriptorId,
        createItemDefinition(descriptor) {
          return createSourceItemDefinition(descriptor, {
            spatial
          });
        },
        hasRecordChanged: hasSourceRecordChanged,
        beforeRemove: beforeRemoveSource,
        spatial
      }),
      ...syncDomTargetItems({
        descriptors: targets,
        recordsById: targetsById,
        beforeRemove: beforeRemoveTarget,
        diagnostics,
        spatial
      })
    ];

    if (changedItemIds.length) {
      spatial.scheduleUpdate({
        ids: changedItemIds,
        reason: OVERLAP_OWNER
      });
    }

    return {
      changedItemIds
    };
  }

  function registerManualTarget(descriptor) {
    const record = registerManualTargetItem({
      descriptor,
      recordsById: targetsById,
      diagnostics,
      spatial
    });

    scheduleUpdate({
      targetIds: [descriptor.targetId]
    });

    return createManualTargetHandle({
      descriptor,
      record,
      scheduleUpdate,
      unregisterTarget
    });
  }

  function unregisterTarget(id) {
    return unregisterTargetItem({
      id,
      recordsById: targetsById
    });
  }

  function scheduleUpdate(options = {}) {
    const scheduleOptions = options || {};
    const ids = getScheduledItemIds(scheduleOptions);

    if (!ids.length) {
      return null;
    }

    return spatial.scheduleUpdate({
      ids,
      reason: scheduleOptions.reason || OVERLAP_OWNER
    });
  }

  function destroy() {
    ruleRef.unregister();
    unregisterSpatialItemGroup(sourcesById);
    unregisterTargetItemGroup(targetsById);
  }

  function getScheduledItemIds(options) {
    return getScheduledOverlapItemIds({
      itemIds: options.itemIds,
      sourceIds: options.sourceIds,
      targetIds: options.targetIds,
      scheduleAll: !hasScheduleIdOptions(options),
      sourcesById,
      targetsById
    });
  }

  function getOwnedItemIds() {
    return getAllOwnedItemIds({
      sourcesById,
      targetsById
    });
  }

  function getOwnedItemIdsForExternalItems(items = []) {
    return getExternalOwnedItemIds({
      items,
      sourcesById,
      targetsById
    });
  }

  function isOwnedItemId(id) {
    return getOwnedItemIds().includes(id);
  }

  function getDebugSnapshot() {
    return {
      sources: Array.from(sourcesById.values()).map(createSourceSummary),
      targets: Array.from(targetsById.values()).map(createTargetSummary)
    };
  }

  function createSourceSummary(record) {
    const item = getItemSnapshot(record);

    return {
      id: record.descriptor.sourceId,
      itemId: record.itemDef.id,
      rect: cloneRect(item?.rect),
      enabled: item?.enabled !== false,
      hasRect: Boolean(item?.rect),
      origin: record.descriptor.origin
    };
  }

  function createTargetSummary(record) {
    const item = getItemSnapshot(record);
    const roles = Array.isArray(item?.roles) ? item.roles : record.itemDef.roles;

    return {
      id: record.descriptor.targetId,
      itemId: record.itemDef.id,
      hookId: record.descriptor.hookId,
      rect: cloneRect(item?.rect),
      enabled: item?.enabled !== false,
      hasRect: Boolean(item?.rect),
      origin: record.descriptor.origin,
      isHitbox: roles.includes(OVERLAP_HITBOX_ROLE)
    };
  }

  function getItemSnapshot(record) {
    if (typeof spatial.getSnapshot !== "function") {
      return null;
    }

    return spatial.getSnapshot(record.itemDef.id);
  }
}

function hasScheduleIdOptions(options = {}) {
  return (
    hasOwn(options, "itemIds") ||
    hasOwn(options, "sourceIds") ||
    hasOwn(options, "targetIds")
  );
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function hasSourceRecordChanged(record, descriptor) {
  return record.descriptor.element !== descriptor.element;
}

function getSourceDescriptorId(descriptor) {
  return descriptor.sourceId;
}

function cloneRect(rect) {
  if (!rect) {
    return null;
  }

  return {
    ...rect
  };
}
