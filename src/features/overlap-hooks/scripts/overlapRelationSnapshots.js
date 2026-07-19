import {
  isOwnedSourceSnapshot,
  isOwnedTargetSnapshot
} from "./overlapRelationFilters.js";

export function getRelationPairInfo({
  spatial,
  event
}) {
  const sourceSnapshot = spatial.getSnapshot(event.sourceId);
  const targetSnapshot = spatial.getSnapshot(event.targetId);

  if (!isOwnedSourceSnapshot(sourceSnapshot) || !isOwnedTargetSnapshot(targetSnapshot)) {
    return null;
  }

  return {
    sourceId: sourceSnapshot.meta.sourceId,
    targetId: targetSnapshot.meta.targetId,
    hookId: targetSnapshot.meta.hookId,
    sourceElement: sourceSnapshot.element,
    targetElement: targetSnapshot.element
  };
}
