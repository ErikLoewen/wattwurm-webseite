const MOTION_QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

export function getHorizontalTravel({ track, viewport, windowObject } = {}) {
  const viewportWidth = viewport?.clientWidth || windowObject?.innerWidth || 0;
  return Math.max(0, (track?.scrollWidth || 0) - viewportWidth);
}

export function initEditorialScrollMotion({
  root,
  track,
  viewport,
  windowObject,
  gsapInstance,
  tuning
} = {}) {
  const mediaQuery = windowObject?.matchMedia?.(MOTION_QUERY);
  let context = null;
  let animation = null;
  let destroyed = false;
  const subscribers = new Set();
  let state = createHorizontalState({ track, viewport, windowObject });

  function publish({
    rawProgress = state.rawProgress,
    active = state.active,
    transition = null
  } = {}) {
    const travelPx = getHorizontalTravel({ track, viewport, windowObject });
    const totalDistance = tuning.handoff.preHorizontalHoldPx + travelPx;
    const progress = getHorizontalProgress({
      consumedScrollDistance: rawProgress * totalDistance,
      horizontalTravelDistance: travelPx,
      preHorizontalHoldPx: tuning.handoff.preHorizontalHoldPx
    });
    state = Object.freeze({
      rawProgress,
      progress,
      travelPx,
      trackX: -travelPx * progress,
      viewportWidth: viewport?.clientWidth || windowObject?.innerWidth || 0,
      trackWidth: track?.scrollWidth || 0,
      active,
      transition
    });
    subscribers.forEach((subscriber) => subscriber(state));
  }

  function stopMotion() {
    animation?.kill?.();
    animation = null;
    context?.revert?.();
    context = null;
    gsapInstance?.set?.(track, { clearProps: "transform" });
  }

  function startMotion() {
    stopMotion();
    if (!root || !track || !mediaQuery?.matches || typeof gsapInstance?.to !== "function") {
      return false;
    }

    context = gsapInstance.context(() => {
      animation = gsapInstance.to(track, {
        x: () => -getHorizontalTravel({ track, viewport, windowObject }),
        ease: (progress) => getHorizontalProgress({
          consumedScrollDistance: progress * getTotalScrollDistance({
            track, viewport, windowObject, tuning
          }),
          horizontalTravelDistance: getHorizontalTravel({ track, viewport, windowObject }),
          preHorizontalHoldPx: tuning.handoff.preHorizontalHoldPx
        }),
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: () => `+=${getTotalScrollDistance({ track, viewport, windowObject, tuning })}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
          onEnter: (self) => publish({
            rawProgress: self.progress, active: true, transition: "enter-forward"
          }),
          onEnterBack: (self) => publish({
            rawProgress: self.progress, active: true, transition: "enter-back"
          }),
          onUpdate: (self) => publish({ rawProgress: self.progress, active: true }),
          onLeave: () => publish({
            rawProgress: 1, active: false, transition: "leave-bottom"
          }),
          onLeaveBack: () => publish({
            rawProgress: 0, active: false, transition: "leave-top"
          })
        }
      });
    }, root);
    publish();
    return true;
  }

  function onMediaChange() {
    if (!destroyed) {
      startMotion();
    }
  }

  mediaQuery?.addEventListener?.("change", onMediaChange);
  startMotion();

  return {
    refresh() {
      if (destroyed) return false;
      return startMotion();
    },
    destroy() {
      if (destroyed) return false;
      destroyed = true;
      mediaQuery?.removeEventListener?.("change", onMediaChange);
      stopMotion();
      publish({ active: false });
      subscribers.clear();
      return true;
    },
    getState() {
      return state;
    },
    subscribe(subscriber) {
      if (typeof subscriber !== "function" || destroyed) return () => {};
      subscribers.add(subscriber);
      subscriber(state);
      return () => subscribers.delete(subscriber);
    }
  };
}

export function getTotalScrollDistance({ track, viewport, windowObject, tuning } = {}) {
  return (tuning?.handoff?.preHorizontalHoldPx || 0) +
    getHorizontalTravel({ track, viewport, windowObject });
}

function createHorizontalState({ track, viewport, windowObject }) {
  return Object.freeze({
    rawProgress: 0,
    progress: 0,
    travelPx: getHorizontalTravel({ track, viewport, windowObject }),
    trackX: 0,
    viewportWidth: viewport?.clientWidth || windowObject?.innerWidth || 0,
    trackWidth: track?.scrollWidth || 0,
    active: false,
    transition: null
  });
}

export function getHorizontalProgress({
  consumedScrollDistance,
  horizontalTravelDistance,
  preHorizontalHoldPx
} = {}) {
  const travel = Math.max(0, horizontalTravelDistance || 0);
  if (travel === 0) return 0;
  const progress = ((consumedScrollDistance || 0) - (preHorizontalHoldPx || 0)) / travel;
  return Math.min(1, Math.max(0, progress));
}
