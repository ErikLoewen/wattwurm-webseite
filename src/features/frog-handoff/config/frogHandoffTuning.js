const tuning = {
  handoff: {
    preHorizontalHoldPx: 96,
    largeFrogCompletionBufferPx: 32
  },
  frogWorld: {
    initialWorldX: 160,
    baselineBottomPx: 24
  },
  frogCatchUp: {
    idealViewportX: 0.2,
    leftTriggerViewportX: 0.05,
    rightTriggerViewportX: 0.35,
    maximumHopViewportFraction: 0.15,
    directionEpsilonPx: 0.01,
    minimumMeaningfulHopPx: 2,
    hardOffscreenThresholdPx: 0,
    worldRightClearancePx: 24,
    maximumPendingJumpCount: 1
  },
  frogHop: {
    anticipationDuration: 0.1,
    takeoffDuration: 0.16,
    ascentDuration: 0.1,
    descentDuration: 0.1,
    landingDuration: 0.12,
    recoveryDuration: 0.16,
    jumpHeightPx: 58,
    anticipationScaleX: 1.08,
    anticipationScaleY: 0.9,
    airborneScaleX: 0.94,
    airborneScaleY: 1.08,
    landingScaleX: 1.12,
    landingScaleY: 0.86,
    forwardRotationDeg: 6,
    reverseRotationDeg: -6
  },
  frogVisual: {
    width: "clamp(76px, 8vw, 124px)"
  }
};

export const FROG_HANDOFF_TUNING = deepFreeze(tuning);

function deepFreeze(value) {
  Object.values(value).forEach((child) => {
    if (child && typeof child === "object" && !Object.isFrozen(child)) deepFreeze(child);
  });
  return Object.freeze(value);
}
