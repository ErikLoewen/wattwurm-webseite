export const OVERLAP_HOOKS_RULE_ID = "overlap-hooks";
export const OVERLAP_SOURCE_ROLE = "overlap-source";
export const OVERLAP_TARGET_ROLE = "overlap-target";
export const OVERLAP_HITBOX_ROLE = "overlap-hitbox";
export const OVERLAP_OWNER = "overlap-hooks";

export function getOverlapSourceItemId(sourceId) {
  return `${OVERLAP_SOURCE_ROLE}:${sourceId}`;
}

export function getOverlapTargetItemId(targetId) {
  return `${OVERLAP_TARGET_ROLE}:${targetId}`;
}
