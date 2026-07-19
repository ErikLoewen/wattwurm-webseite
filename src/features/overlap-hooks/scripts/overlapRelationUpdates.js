import {
  assignGeometryState,
  hasRelationGeometryChanged
} from "./overlapGeometry.js";
import {
  dispatchOverlapCallback
} from "./overlapCallbackDispatch.js";
import {
  OVERLAP_PAIR_STATES
} from "./overlapPairState.js";
import {
  OVERLAP_CALLBACK_REASONS
} from "./utils/overlapReasons.js";

export function updateOverlapPair({
  pair,
  event,
  diagnostics,
  scheduling
}) {
  if (pair.state === OVERLAP_PAIR_STATES.INSIDE_UNHANDLED) {
    assignGeometryState(pair, event);
    return;
  }

  if (pair.state !== OVERLAP_PAIR_STATES.INSIDE_HANDLED) {
    return;
  }

  if (!hasRelationGeometryChanged(pair, event)) {
    return;
  }

  assignGeometryState(pair, event);
  dispatchOverlapCallback({
    hook: pair.hook,
    pair,
    phase: "update",
    callbackName: "onUpdate",
    reason: OVERLAP_CALLBACK_REASONS.GEOMETRY,
    diagnostics,
    scheduling
  });
}
