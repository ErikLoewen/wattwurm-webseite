import {
  createTargetItemDefinition
} from "./overlapSpatialItemDefinitions.js";
import {
  applyOverlapTargetStyling
} from "./overlapTargetStyling.js";

export function syncDomTargetItems({
  descriptors = [],
  recordsById,
  beforeRemove,
  diagnostics,
  spatial
}) {
  const nextDomIds = new Set(descriptors.map(getTargetDescriptorId));
  const changedItemIds = [];

  removeMissingDomTargets({
    nextDomIds,
    recordsById,
    beforeRemove
  });

  descriptors.forEach((descriptor) => {
    syncDomTarget({
      descriptor,
      recordsById,
      diagnostics,
      spatial,
      changedItemIds
    });
  });

  return changedItemIds;
}

export function registerManualTargetItem({
  descriptor,
  recordsById,
  diagnostics,
  spatial
}) {
  const currentRecord = recordsById.get(descriptor.targetId);

  if (currentRecord) {
    diagnostics?.addDuplicateTargetId?.({
      id: descriptor.targetId,
      count: 2
    });
    throw new Error(`Overlap target already exists: ${descriptor.targetId}`);
  }

  return registerTargetRecord({
    descriptor,
    recordsById,
    spatial
  });
}

export function unregisterTargetItem({
  id,
  recordsById
}) {
  const record = recordsById.get(id);

  if (!record) {
    return false;
  }

  cleanupRecord(record);
  recordsById.delete(id);

  return true;
}

export function unregisterTargetItemGroup(recordsById) {
  Array.from(recordsById.keys()).forEach((id) => {
    unregisterTargetItem({
      id,
      recordsById
    });
  });
}

function removeMissingDomTargets({
  nextDomIds,
  recordsById,
  beforeRemove
}) {
  Array.from(recordsById.entries()).forEach(([id, record]) => {
    if (record.descriptor.origin !== "dom" || nextDomIds.has(id)) {
      return;
    }

    beforeRemove?.(id);
    cleanupRecord(record);
    recordsById.delete(id);
  });
}

function syncDomTarget({
  descriptor,
  recordsById,
  diagnostics,
  spatial,
  changedItemIds
}) {
  const currentRecord = recordsById.get(descriptor.targetId);

  if (!currentRecord) {
    const record = registerTargetRecord({
      descriptor,
      recordsById,
      spatial
    });

    changedItemIds.push(record.itemDef.id);
    return;
  }

  if (currentRecord.descriptor.origin !== "dom") {
    diagnostics?.addDuplicateTargetId?.({
      id: descriptor.targetId,
      count: 2
    });
    return;
  }

  if (!hasTargetRecordChanged(currentRecord, descriptor)) {
    return;
  }

  updateTargetRecord({
    currentRecord,
    descriptor,
    changedItemIds
  });
}

function registerTargetRecord({
  descriptor,
  recordsById,
  spatial
}) {
  const cleanupStyling = descriptor.origin === "manual"
    ? applyOverlapTargetStyling(descriptor.element)
    : null;
  const itemDef = createTargetItemDefinition(descriptor);

  try {
    const ref = spatial.registerItem(itemDef);
    const record = {
      descriptor,
      itemDef,
      ref,
      cleanupStyling
    };

    recordsById.set(descriptor.targetId, record);

    return record;
  } catch (error) {
    cleanupStyling?.();
    throw error;
  }
}

function updateTargetRecord({
  currentRecord,
  descriptor,
  changedItemIds
}) {
  const itemDef = createTargetItemDefinition(descriptor);

  currentRecord.ref.update({
    roles: itemDef.roles,
    element: itemDef.element,
    getRect: itemDef.getRect,
    meta: itemDef.meta
  });
  currentRecord.descriptor = descriptor;
  currentRecord.itemDef = itemDef;
  changedItemIds.push(itemDef.id);
}

function cleanupRecord(record) {
  record.cleanupStyling?.();
  record.ref.unregister();
}

function hasTargetRecordChanged(record, descriptor) {
  return (
    record.descriptor.element !== descriptor.element ||
    record.descriptor.hookId !== descriptor.hookId ||
    record.descriptor.isHitbox !== descriptor.isHitbox ||
    record.descriptor.origin !== descriptor.origin
  );
}

function getTargetDescriptorId(descriptor) {
  return descriptor.targetId;
}
