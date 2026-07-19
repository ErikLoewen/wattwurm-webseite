import {
  isHandledHookPair
} from "./overlapPairState.js";
import {
  OVERLAP_CALLBACK_REASONS
} from "./utils/overlapReasons.js";

export function removeHookPairs({
  pairsByKey,
  hookId,
  removePair
}) {
  removePairs({
    pairs: getMatchingPairs(pairsByKey, (pair) => {
      return isHandledHookPair(pair, hookId);
    }),
    removePair,
    reason: OVERLAP_CALLBACK_REASONS.HOOK_UNREGISTERED
  });
}

export function removeSourcePairs({
  pairsByKey,
  sourceId,
  removePair,
  reason = OVERLAP_CALLBACK_REASONS.SOURCE_UNREGISTERED
}) {
  const pairs = getMatchingPairs(pairsByKey, (pair) => {
    return pair.sourceId === sourceId;
  });

  removePairs({
    pairs,
    removePair,
    reason
  });

  return pairs.length;
}

export function removeTargetPairs({
  pairsByKey,
  targetId,
  removePair,
  reason = OVERLAP_CALLBACK_REASONS.TARGET_UNREGISTERED
}) {
  const pairs = getMatchingPairs(pairsByKey, (pair) => {
    return pair.targetId === targetId;
  });

  removePairs({
    pairs,
    removePair,
    reason
  });

  return pairs.length;
}

export function removeAllPairs({
  pairsByKey,
  removePair
}) {
  removePairs({
    pairs: Array.from(pairsByKey.entries()),
    removePair,
    reason: OVERLAP_CALLBACK_REASONS.DESTROY
  });
}

function removePairs({
  pairs,
  removePair,
  reason
}) {
  pairs.forEach(([pairKey, pair]) => {
    removePair({
      pairKey,
      pair,
      reason
    });
  });
}

function getMatchingPairs(pairsByKey, matchesPair) {
  return Array.from(pairsByKey.entries()).filter((entry) => {
    return matchesPair(entry[1]);
  });
}
