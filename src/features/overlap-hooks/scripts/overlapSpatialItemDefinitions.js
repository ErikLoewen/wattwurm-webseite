import {
  OVERLAP_HITBOX_ROLE,
  OVERLAP_OWNER,
  OVERLAP_SOURCE_ROLE,
  OVERLAP_TARGET_ROLE,
  getOverlapSourceItemId,
  getOverlapTargetItemId
} from "./utils/overlapSpatialIds.js";

export function createSourceItemDefinition(descriptor) {
  return {
    id: getOverlapSourceItemId(descriptor.sourceId),
    roles: [OVERLAP_SOURCE_ROLE],
    element: descriptor.element,
    getRect: createElementRectReader(descriptor.element),
    meta: {
      owner: OVERLAP_OWNER,
      kind: "source",
      sourceId: descriptor.sourceId,
      origin: descriptor.origin
    }
  };
}

export function createTargetItemDefinition(descriptor) {
  return {
    id: getOverlapTargetItemId(descriptor.targetId),
    roles: getTargetRoles(descriptor),
    element: descriptor.element,
    getRect: createElementRectReader(descriptor.element),
    meta: removeEmptyMeta({
      owner: OVERLAP_OWNER,
      kind: "target",
      targetId: descriptor.targetId,
      hookId: descriptor.hookId,
      origin: descriptor.origin,
      targetMeta: cloneDescriptorMeta(descriptor.meta)
    })
  };
}

function createElementRectReader(element) {
  return function getRect() {
    return element.getBoundingClientRect();
  };
}

function getTargetRoles(descriptor) {
  if (descriptor.isHitbox === true) {
    return [
      OVERLAP_TARGET_ROLE,
      OVERLAP_HITBOX_ROLE
    ];
  }

  return [OVERLAP_TARGET_ROLE];
}

function cloneDescriptorMeta(meta) {
  if (meta == null) {
    return null;
  }

  if (Array.isArray(meta)) {
    return [...meta];
  }

  if (typeof meta === "object") {
    return {
      ...meta
    };
  }

  return meta;
}

function removeEmptyMeta(meta) {
  return Object.fromEntries(
    Object.entries(meta).filter((entry) => {
      return entry[1] !== null && entry[1] !== undefined;
    })
  );
}
