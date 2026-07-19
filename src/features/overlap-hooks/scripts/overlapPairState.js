import {
  createGeometryState
} from "./overlapGeometry.js";

export const OVERLAP_PAIR_STATES = {
  OUTSIDE: "outside",
  INSIDE_HANDLED: "inside-handled",
  INSIDE_UNHANDLED: "inside-unhandled",
  REMOVED: "removed"
};

export function createOverlapPair({
  event,
  pairInfo,
  hook = null,
  state
}) {
  return {
    state,
    handled: state === OVERLAP_PAIR_STATES.INSIDE_HANDLED,
    lastPhase: "enter",
    hook,
    ...pairInfo,
    sourceItemId: event.sourceId,
    targetItemId: event.targetId,
    ...createGeometryState(event)
  };
}

export function isHandledHookPair(pair, hookId) {
  return (
    pair.state === OVERLAP_PAIR_STATES.INSIDE_HANDLED &&
    pair.hookId === hookId
  );
}
