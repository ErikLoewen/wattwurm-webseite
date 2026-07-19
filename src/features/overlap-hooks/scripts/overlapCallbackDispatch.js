import {
  createOverlapPayload
} from "./overlapGeometry.js";

export function dispatchOverlapCallback({
  hook,
  pair,
  phase,
  callbackName,
  reason,
  diagnostics,
  scheduling
}) {
  const callback = hook?.[callbackName];

  if (typeof callback !== "function") {
    return;
  }

  if (typeof scheduling?.runDuringDispatch === "function") {
    scheduling.runDuringDispatch(invokeCallback);
    return;
  }

  invokeCallback();

  function invokeCallback() {
    try {
      callback(createOverlapPayload({
        phase,
        pair,
        reason
      }));
    } catch (error) {
      diagnostics?.addCallbackError?.({
        hookId: pair.hookId,
        phase,
        sourceId: pair.sourceId,
        targetId: pair.targetId,
        error
      });
    }
  }
}
