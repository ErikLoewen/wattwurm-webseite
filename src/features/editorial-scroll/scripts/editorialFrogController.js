export function getFrogScreenX({ trackX, frogWorldX } = {}) {
  return (trackX || 0) + (frogWorldX || 0);
}

export function getMaximumWorldX({ trackWidth, frogWidth, worldRightClearancePx } = {}) {
  return Math.max(0, (trackWidth || 0) - (frogWidth || 0) - (worldRightClearancePx || 0));
}

export function calculateBoundedHopDistance({
  currentScreenX,
  idealScreenX,
  maximumHopDistance
} = {}) {
  const missingDistance = (idealScreenX || 0) - (currentScreenX || 0);
  return Math.sign(missingDistance) * Math.min(
    Math.abs(missingDistance),
    Math.max(0, maximumHopDistance || 0)
  );
}

export function validateDirectionalCatchUp({ tuning } = {}) {
  const catchUp = tuning?.frogCatchUp;
  const corridor = [
    catchUp?.leftTriggerViewportX,
    catchUp?.idealViewportX,
    catchUp?.rightTriggerViewportX
  ];
  const validCorridor = corridor.every((value) => Number.isFinite(value) && value >= 0 && value <= 1) &&
    corridor[0] < corridor[1] && corridor[1] < corridor[2];
  const valid = Boolean(
    validCorridor &&
    Number.isFinite(catchUp?.maximumHopViewportFraction) &&
    catchUp.maximumHopViewportFraction > 0 &&
    catchUp.maximumPendingJumpCount === 1
  );
  return Object.freeze({ valid, error: valid ? null : "Invalid bidirectional frog corridor." });
}

export function getCatchUpHop({ horizontalState, frogWorldX, frogWidth, tuning } = {}) {
  const catchUp = tuning.frogCatchUp;
  const viewportWidth = horizontalState?.viewportWidth || 0;
  const currentScreenX = getFrogScreenX({
    trackX: horizontalState?.trackX,
    frogWorldX
  });
  const idealScreenX = viewportWidth * catchUp.idealViewportX;
  const leftTriggerScreenX = viewportWidth * catchUp.leftTriggerViewportX;
  const rightTriggerScreenX = viewportWidth * catchUp.rightTriggerViewportX;
  const maximumHopDistance = viewportWidth * catchUp.maximumHopViewportFraction;
  const maximumWorldX = getMaximumWorldX({
    trackWidth: horizontalState?.trackWidth,
    frogWidth,
    worldRightClearancePx: catchUp.worldRightClearancePx
  });
  const boundedDistance = calculateBoundedHopDistance({
    currentScreenX,
    idealScreenX,
    maximumHopDistance
  });
  const targetWorldX = clamp((frogWorldX || 0) + boundedDistance, 0, maximumWorldX);
  const acceptedHopDistance = targetWorldX - (frogWorldX || 0);

  return Object.freeze({
    currentScreenX,
    idealScreenX,
    leftTriggerScreenX,
    rightTriggerScreenX,
    maximumHopDistance,
    acceptedHopDistance,
    acceptedTargetWorldX: targetWorldX,
    maximumWorldX
  });
}

export function initEditorialFrogController({
  createHop,
  renderWorld,
  resetHop,
  tuning
} = {}) {
  const validation = validateDirectionalCatchUp({ tuning });
  if (!validation.valid) return createInvalidController(validation.error);

  const world = tuning.frogWorld;
  const catchUp = tuning.frogCatchUp;
  let state = "inactive";
  let timeline = null;
  let horizontalState = createEmptyHorizontalState();
  let previousTrackX = null;
  let horizontalDirection = -1;
  let frogWorldX = world.initialWorldX;
  let renderedWorldX = frogWorldX;
  let renderedFrogWidth = 0;
  let acceptedTargetWorldX = frogWorldX;
  let acceptedHopDistance = 0;
  let horizontalJumpProgress = 0;
  let pendingJumpCount = 0;
  let blockedDirection = 0;
  let reentryResetCount = 0;
  let destroyed = false;

  function updateHorizontal(nextState = {}) {
    if (destroyed) return false;
    const wasActive = horizontalState.active;
    const nextTrackX = Number.isFinite(nextState.trackX) ? nextState.trackX : 0;
    updateDirection(nextTrackX);
    horizontalState = Object.freeze({ ...createEmptyHorizontalState(), ...nextState });

    if (!horizontalState.active) {
      settleActiveHop();
      state = "inactive";
      pendingJumpCount = 0;
      return false;
    }
    if (horizontalState.transition === "enter-back") {
      resetForEntryFromBelow();
      return true;
    }
    if (!wasActive || state === "inactive") activateWorld();
    if (state === "jumping" || state === "landing") {
      pendingJumpCount = catchUp.maximumPendingJumpCount;
      return false;
    }
    return requestCatchUpIfEligible();
  }

  function updateDirection(nextTrackX) {
    if (previousTrackX !== null) {
      const delta = nextTrackX - previousTrackX;
      if (Math.abs(delta) > catchUp.directionEpsilonPx) {
        horizontalDirection = Math.sign(delta);
        if (blockedDirection && blockedDirection !== horizontalDirection) blockedDirection = 0;
      }
    }
    previousTrackX = nextTrackX;
  }

  function activateWorld() {
    frogWorldX = clampWorldX(world.initialWorldX);
    restoreStableWorld();
    horizontalDirection = horizontalDirection || -1;
    state = "idle";
  }

  function resetForEntryFromBelow() {
    settleActiveHop();
    resetHop?.();
    pendingJumpCount = 0;
    blockedDirection = 0;
    horizontalDirection = 1;
    const idealScreenX = horizontalState.viewportWidth * catchUp.idealViewportX;
    frogWorldX = clampWorldX(idealScreenX - horizontalState.trackX);
    restoreStableWorld();
    state = "idle";
    reentryResetCount += 1;
  }

  function restoreStableWorld() {
    renderedWorldX = frogWorldX;
    acceptedTargetWorldX = frogWorldX;
    acceptedHopDistance = 0;
    horizontalJumpProgress = 0;
    renderWorld?.(frogWorldX);
  }

  function requestCatchUpIfEligible() {
    if (blockedDirection === horizontalDirection) return false;
    const hop = getCatchUpHop({
      horizontalState,
      frogWorldX,
      frogWidth: renderedFrogWidth,
      tuning
    });
    const frogScreenRight = hop.currentScreenX + renderedFrogWidth;
    const needsRightHop = horizontalDirection < 0 && (
      hop.currentScreenX <= hop.leftTriggerScreenX ||
      frogScreenRight <= catchUp.hardOffscreenThresholdPx
    );
    const needsLeftHop = horizontalDirection > 0 &&
      hop.currentScreenX >= hop.rightTriggerScreenX;
    if (!needsRightHop && !needsLeftHop) return false;
    if (Math.abs(hop.acceptedHopDistance) < catchUp.minimumMeaningfulHopPx) {
      settleAtBoundary({
        worldX: horizontalDirection > 0 ? 0 : hop.maximumWorldX,
        direction: horizontalDirection
      });
      return false;
    }

    acceptedHopDistance = hop.acceptedHopDistance;
    acceptedTargetWorldX = hop.acceptedTargetWorldX;
    horizontalJumpProgress = 0;
    state = "jumping";
    timeline = createHop?.({
      fromX: frogWorldX,
      toX: acceptedTargetWorldX,
      direction: Math.sign(acceptedHopDistance),
      onHorizontalProgress: renderHopProgress,
      onLanding: commitLanding,
      onComplete: finishHop
    }) || null;
    if (!timeline) state = "idle";
    return Boolean(timeline);
  }

  function renderHopProgress(progress) {
    if (state !== "jumping" && state !== "landing") return;
    horizontalJumpProgress = clamp(progress, 0, 1);
    renderedWorldX = interpolate(frogWorldX, acceptedTargetWorldX, horizontalJumpProgress);
    renderWorld?.(renderedWorldX);
  }

  function commitLanding() {
    frogWorldX = acceptedTargetWorldX;
    renderedWorldX = frogWorldX;
    horizontalJumpProgress = 0;
    renderWorld?.(frogWorldX);
    if (state !== "inactive") state = "landing";
  }

  function finishHop() {
    timeline = null;
    if (state === "inactive" || destroyed) return;
    state = "idle";
    pendingJumpCount = 0;
    requestCatchUpIfEligible();
  }

  function settleActiveHop() {
    if (!timeline) return;
    timeline.kill?.();
    timeline = null;
    commitLanding();
    resetHop?.();
  }

  function settleAtBoundary({ worldX, direction }) {
    frogWorldX = clampWorldX(worldX);
    restoreStableWorld();
    blockedDirection = direction;
    pendingJumpCount = 0;
    state = "idle";
  }

  function clampWorldX(value) {
    return clamp(value, 0, getMaximumWorldX({
      trackWidth: horizontalState.trackWidth,
      frogWidth: renderedFrogWidth,
      worldRightClearancePx: catchUp.worldRightClearancePx
    }));
  }

  function reset({ nextHorizontalState, frogWidth = renderedFrogWidth } = {}) {
    settleActiveHop();
    horizontalState = Object.freeze({
      ...createEmptyHorizontalState(),
      ...nextHorizontalState
    });
    previousTrackX = horizontalState.trackX;
    horizontalDirection = -1;
    renderedFrogWidth = Math.max(0, frogWidth || 0);
    frogWorldX = clampWorldX(world.initialWorldX);
    restoreStableWorld();
    pendingJumpCount = 0;
    blockedDirection = 0;
    state = horizontalState.active ? "idle" : "inactive";
    if (horizontalState.transition === "enter-back") resetForEntryFromBelow();
    else if (state === "idle") requestCatchUpIfEligible();
    return true;
  }

  return {
    updateHorizontal,
    prepareRefresh() {
      settleActiveHop();
      pendingJumpCount = 0;
      state = "inactive";
      return true;
    },
    refresh: reset,
    destroy() {
      if (destroyed) return false;
      settleActiveHop();
      destroyed = true;
      state = "inactive";
      pendingJumpCount = 0;
      horizontalJumpProgress = 0;
      horizontalState = createEmptyHorizontalState();
      return true;
    },
    getState() {
      const hop = getCatchUpHop({
        horizontalState,
        frogWorldX,
        frogWidth: renderedFrogWidth,
        tuning
      });
      return Object.freeze({
        state,
        frogWorldX,
        renderedWorldX,
        frogScreenX: hop.currentScreenX,
        renderedFrogWidth,
        acceptedTargetWorldX,
        acceptedHopDistance,
        horizontalJumpProgress,
        pendingJumpCount,
        blockedDirection,
        horizontalDirection,
        previousTrackX,
        reentryResetCount,
        maximumWorldX: hop.maximumWorldX,
        maximumHopDistance: hop.maximumHopDistance,
        leftTriggerScreenX: hop.leftTriggerScreenX,
        rightTriggerScreenX: hop.rightTriggerScreenX,
        idealScreenX: hop.idealScreenX,
        horizontalState,
        destroyed
      });
    }
  };
}

function createEmptyHorizontalState() {
  return Object.freeze({
    progress: 0,
    travelPx: 0,
    trackX: 0,
    viewportWidth: 0,
    trackWidth: 0,
    active: false,
    transition: null
  });
}

function createInvalidController(error) {
  return {
    updateHorizontal() { return false; },
    prepareRefresh() { return false; },
    refresh() { return false; },
    destroy() { return false; },
    getState() {
      return Object.freeze({ state: "inactive", error, destroyed: false });
    }
  };
}

function interpolate(start, end, progress) {
  return start + (end - start) * progress;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}
