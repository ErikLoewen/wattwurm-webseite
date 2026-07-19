export function syncSpatialItemGroup({
  descriptors,
  recordsById,
  getDescriptorId,
  createItemDefinition,
  hasRecordChanged,
  beforeRemove,
  spatial
}) {
  const nextIds = new Set(descriptors.map(getDescriptorId));
  const changedItemIds = [];

  Array.from(recordsById.keys()).forEach((id) => {
    if (nextIds.has(id)) {
      return;
    }

    beforeRemove?.(id);
    recordsById.get(id).ref.unregister();
    recordsById.delete(id);
  });

  descriptors.forEach((descriptor) => {
    const id = getDescriptorId(descriptor);
    const currentRecord = recordsById.get(id);

    if (!currentRecord) {
      registerNewRecord({
        descriptor,
        recordsById,
        id,
        createItemDefinition,
        changedItemIds,
        spatial
      });
      return;
    }

    if (!hasRecordChanged(currentRecord, descriptor)) {
      return;
    }

    updateCurrentRecord({
      currentRecord,
      descriptor,
      createItemDefinition,
      changedItemIds
    });
  });

  return changedItemIds;
}

export function unregisterSpatialItemGroup(recordsById) {
  Array.from(recordsById.values()).forEach((record) => {
    record.ref.unregister();
  });
  recordsById.clear();
}

function registerNewRecord({
  descriptor,
  recordsById,
  id,
  createItemDefinition,
  changedItemIds,
  spatial
}) {
  const itemDef = createItemDefinition(descriptor);
  const ref = spatial.registerItem(itemDef);

  recordsById.set(id, {
    descriptor,
    itemDef,
    ref
  });
  changedItemIds.push(itemDef.id);
}

function updateCurrentRecord({
  currentRecord,
  descriptor,
  createItemDefinition,
  changedItemIds
}) {
  const itemDef = createItemDefinition(descriptor);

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
