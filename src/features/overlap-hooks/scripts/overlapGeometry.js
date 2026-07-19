import {
  rectEquals
} from "../../../core/spatial/index.js";

export function createGeometryState(relation) {
  const sourceRect = cloneRect(relation?.sourceRect);
  const targetRect = cloneRect(relation?.targetRect);
  const overlapRect = cloneRect(relation?.overlapRect);

  return {
    sourceRect,
    targetRect,
    overlapRect,
    overlapRatio: getOverlapRatio({
      overlapRect,
      targetRect
    })
  };
}

export function createOverlapPayload({
  phase,
  pair,
  reason
}) {
  return {
    phase,
    hookId: pair.hookId,
    sourceId: pair.sourceId,
    targetId: pair.targetId,
    sourceItemId: pair.sourceItemId,
    targetItemId: pair.targetItemId,
    sourceElement: pair.sourceElement,
    targetElement: pair.targetElement,
    sourceRect: cloneRect(pair.sourceRect),
    targetRect: cloneRect(pair.targetRect),
    overlapRect: cloneRect(pair.overlapRect),
    overlapRatio: pair.overlapRatio,
    reason
  };
}

export function assignGeometryState(pair, relation) {
  const geometry = createGeometryState(relation);

  pair.sourceRect = geometry.sourceRect;
  pair.targetRect = geometry.targetRect;
  pair.overlapRect = geometry.overlapRect;
  pair.overlapRatio = geometry.overlapRatio;
}

export function hasRelationGeometryChanged(pair, relation) {
  return (
    !rectEquals(pair.sourceRect, relation?.sourceRect) ||
    !rectEquals(pair.targetRect, relation?.targetRect) ||
    !rectEquals(pair.overlapRect, relation?.overlapRect)
  );
}

function cloneRect(rect) {
  if (!rect) {
    return null;
  }

  return {
    ...rect
  };
}

function getOverlapRatio({
  overlapRect,
  targetRect
}) {
  const targetArea = getArea(targetRect);

  if (!targetArea) {
    return 0;
  }

  return getArea(overlapRect) / targetArea;
}

function getArea(rect) {
  if (!rect) {
    return 0;
  }

  return rect.width * rect.height;
}
