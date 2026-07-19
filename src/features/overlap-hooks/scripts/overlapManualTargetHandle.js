export function createManualTargetHandle({
  descriptor,
  record,
  scheduleUpdate,
  unregisterTarget
}) {
  return {
    id: descriptor.targetId,
    itemId: record.itemDef.id,
    update() {
      return scheduleUpdate({
        targetIds: [descriptor.targetId]
      });
    },
    unregister() {
      return unregisterTarget(descriptor.targetId);
    }
  };
}
