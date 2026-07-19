import {
  OVERLAP_HOOKS_RULE_ID,
  OVERLAP_OWNER
} from "./utils/overlapSpatialIds.js";

const RELATION_EVENT_TYPES = new Set([
  "relation-enter",
  "relation-update",
  "relation-leave"
]);

export function isOwnedRelationEvent(event) {
  return Boolean(
    event &&
    RELATION_EVENT_TYPES.has(event.type) &&
    event.ruleId === OVERLAP_HOOKS_RULE_ID
  );
}

export function isOwnedSourceSnapshot(snapshot) {
  return Boolean(
    snapshot?.meta?.owner === OVERLAP_OWNER &&
    snapshot.meta.kind === "source" &&
    snapshot.meta.sourceId
  );
}

export function isOwnedTargetSnapshot(snapshot) {
  return Boolean(
    snapshot?.meta?.owner === OVERLAP_OWNER &&
    snapshot.meta.kind === "target" &&
    snapshot.meta.targetId &&
    snapshot.meta.hookId
  );
}
