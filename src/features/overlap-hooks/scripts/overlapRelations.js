import {
  createPairKey
} from "./utils/pairKeys.js";
import {
  assignGeometryState
} from "./overlapGeometry.js";
import {
  dispatchOverlapCallback
} from "./overlapCallbackDispatch.js";
import {
  OVERLAP_PAIR_STATES,
  createOverlapPair
} from "./overlapPairState.js";
import {
  isOwnedRelationEvent
} from "./overlapRelationFilters.js";
import {
  getRelationPairInfo
} from "./overlapRelationSnapshots.js";
import {
  updateOverlapPair
} from "./overlapRelationUpdates.js";
import {
  removeAllPairs,
  removeHookPairs,
  removeSourcePairs,
  removeTargetPairs
} from "./overlapRelationRemoval.js";
import {
  OVERLAP_CALLBACK_REASONS
} from "./utils/overlapReasons.js";

export function initOverlapRelations({
  spatial,
  registry,
  diagnostics,
  scheduling
} = {}) {
  const pairsByKey = new Map();
  const unsubscribe = spatial.subscribe((event) => {
    handleRelationEvent(event);
  });

  return {
    unregisterHook,
    unregisterSource,
    unregisterTarget,
    getDebugSnapshot,
    destroy
  };

  function handleRelationEvent(event) {
    if (!isOwnedRelationEvent(event)) {
      return;
    }

    if (event.sourceId === event.targetId) {
      return;
    }

    if (event.type === "relation-leave") {
      handleLeave(event, OVERLAP_CALLBACK_REASONS.NO_OVERLAP);
      return;
    }

    if (event.type === "relation-update") {
      handleUpdate(event);
      return;
    }

    handleEnter(event);
  }

  function handleEnter(event) {
    const pairKey = createPairKey(event.sourceId, event.targetId);
    const existingPair = pairsByKey.get(pairKey);

    if (existingPair) {
      assignGeometryState(existingPair, event);
      existingPair.lastPhase = "enter";
      return;
    }

    const pairInfo = getRelationPairInfo({
      spatial,
      event
    });

    if (!pairInfo) {
      return;
    }

    const hook = registry.getHook(pairInfo.hookId);

    if (!hook) {
      pairsByKey.set(pairKey, createOverlapPair({
        event,
        pairInfo,
        state: OVERLAP_PAIR_STATES.INSIDE_UNHANDLED
      }));
      diagnostics?.addUnknownHookId?.({
        hookId: pairInfo.hookId,
        sourceId: pairInfo.sourceId,
        targetId: pairInfo.targetId
      });
      return;
    }

    const pair = createOverlapPair({
      event,
      pairInfo,
      hook,
      state: OVERLAP_PAIR_STATES.INSIDE_HANDLED
    });

    pairsByKey.set(pairKey, pair);
    dispatchOverlapCallback({
      hook,
      pair,
      phase: "enter",
      callbackName: "onEnter",
      reason: OVERLAP_CALLBACK_REASONS.INITIAL,
      diagnostics,
      scheduling
    });
  }

  function handleUpdate(event) {
    const pair = pairsByKey.get(createPairKey(event.sourceId, event.targetId));

    if (!pair) {
      return;
    }

    pair.lastPhase = "update";
    updateOverlapPair({
      pair,
      event,
      diagnostics,
      scheduling
    });
  }

  function handleLeave(event, reason) {
    const pairKey = createPairKey(event.sourceId, event.targetId);
    const pair = pairsByKey.get(pairKey);

    if (!pair) {
      return;
    }

    assignGeometryState(pair, event);
    removePair({
      pairKey,
      pair,
      reason
    });
  }

  function unregisterHook(id) {
    removeHookPairs({
      pairsByKey,
      hookId: id,
      removePair
    });

    return registry.unregisterHook(id);
  }

  function unregisterSource(id, reason = OVERLAP_CALLBACK_REASONS.SOURCE_UNREGISTERED) {
    return removeSourcePairs({
      pairsByKey,
      sourceId: id,
      reason,
      removePair
    });
  }

  function unregisterTarget(id, reason = OVERLAP_CALLBACK_REASONS.TARGET_UNREGISTERED) {
    return removeTargetPairs({
      pairsByKey,
      targetId: id,
      reason,
      removePair
    });
  }

  function destroy() {
    removeAllPairs({
      pairsByKey,
      removePair
    });
    pairsByKey.clear();
    unsubscribe();
  }

  function removePair({
    pairKey,
    pair,
    reason
  }) {
    pair.lastPhase = "leave";
    pair.state = OVERLAP_PAIR_STATES.REMOVED;
    pairsByKey.delete(pairKey);

    if (pair.handled) {
      dispatchOverlapCallback({
        hook: pair.hook,
        pair,
        phase: "leave",
        callbackName: "onLeave",
        reason,
        diagnostics,
        scheduling
      });
    }
  }

  function getDebugSnapshot() {
    return {
      pairs: Array.from(pairsByKey.entries()).map(([pairKey, pair]) => {
        return {
          key: pairKey,
          sourceId: pair.sourceId,
          targetId: pair.targetId,
          hookId: pair.hookId,
          sourceItemId: pair.sourceItemId,
          targetItemId: pair.targetItemId,
          state: pair.state,
          handled: pair.handled,
          unknownHook: !pair.handled,
          lastPhase: pair.lastPhase,
          sourceRect: cloneRect(pair.sourceRect),
          targetRect: cloneRect(pair.targetRect),
          overlapRect: cloneRect(pair.overlapRect),
          overlapRatio: pair.overlapRatio
        };
      })
    };
  }
}

function cloneRect(rect) {
  if (!rect) {
    return null;
  }

  return {
    ...rect
  };
}
