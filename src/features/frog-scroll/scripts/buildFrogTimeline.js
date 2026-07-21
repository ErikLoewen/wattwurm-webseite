import {
  clampFrogProgress,
  getFrogPhase,
  getFrogPose,
  getFrogRotation,
  getFrogRouteScale,
  getFrogSquashState,
  getFrogStyleBlend,
  getFrogStyleState,
  getFrogZIndex
} from "./frogProgressMap.js";
import { interpolateFrogRoute } from "./frogRouteGeometry.js";
import {
  applyFrogLayerOpacities,
  getFrogLayerOpacities
} from "./frogStyleBlend.js";
import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

export function initFrogTimeline({
  scene,
  actor,
  realLayer,
  sketchLayer,
  poseController,
  getGeometry,
  onStateChange,
  gsapInstance,
  ScrollTriggerPlugin,
  getScrollEnd,
  tuning = FROG_SCROLL_TUNING
} = {}) {
  if (!hasDependencies({ scene, actor, poseController, getGeometry, gsapInstance, ScrollTriggerPlugin })) {
    return createInertTimeline();
  }

  let route = getGeometry();
  let destroyed = false;
  let currentProgress = 0;
  let timeline = null;
  let scrollTrigger = null;

  try {
    timeline = gsapInstance.timeline({
      paused: true,
      onUpdate() {
        if (!destroyed) {
          renderProgress(timeline.progress());
        }
      }
    });
  } catch (error) {
    return createInertTimeline(error, "timeline");
  }
  addTimelineLabels(timeline, tuning);
  timeline.to({}, { duration: 1, ease: "none" }, 0);

  try {
    scrollTrigger = ScrollTriggerPlugin.create({
      trigger: scene,
      start: tuning.scrollTrigger.start,
      end: getScrollEnd || tuning.scrollTrigger.end,
      scrub: tuning.scrollTrigger.scrub,
      pin: false,
      invalidateOnRefresh: true,
      animation: timeline,
      onRefreshInit() {
        if (!destroyed) {
          route = getGeometry();
          timeline.invalidate?.();
        }
      },
      onUpdate(self) {
        renderProgress(self.progress);
      }
    });
  } catch (error) {
    timeline.kill?.();
    return createInertTimeline(error, "scroll-trigger");
  }

  renderProgress(scrollTrigger.progress ?? timeline.progress?.() ?? 0);

  return {
    initialized: true,
    error: null,
    errorType: null,
    refresh() {
      if (destroyed) {
        return false;
      }

      scrollTrigger.refresh?.();
      return true;
    },
    getProgress() {
      return currentProgress;
    },
    destroy() {
      if (destroyed) {
        return;
      }

      destroyed = true;
      scrollTrigger.kill?.();
      timeline.kill?.();
      scrollTrigger = null;
      timeline = null;
      route = null;
    }
  };

  function renderProgress(progress) {
    if (destroyed || !route) {
      return;
    }

    currentProgress = clampFrogProgress({ progress });
    const state = getProgressState({ progress: currentProgress, route, tuning });

    poseController.setPose({ pose: state.pose });
    applyFrogLayerOpacities({ realLayer, sketchLayer, blend: state.styleBlend });
    applyActorMotion({ actor, state });
    actor.setAttribute?.("data-frog-style", state.style);
    onStateChange?.(state);
  }
}

export function getFrogTimelineLabels({ tuning = FROG_SCROLL_TUNING } = {}) {
  return Object.freeze(createTimelineLabels(tuning));
}

function getProgressState({ progress, route, tuning }) {
  const styleBlend = getFrogStyleBlend({ progress, tuning });
  const opacities = getFrogLayerOpacities({ blend: styleBlend });
  return Object.freeze({
    progress,
    phase: getFrogPhase({ progress, tuning }),
    pose: getFrogPose({ progress, tuning }),
    style: getFrogStyleState({ progress, tuning }),
    styleBlend,
    ...opacities,
    routePoint: interpolateFrogRoute({ progress, route, tuning }),
    routeScale: getFrogRouteScale({ progress, tuning }),
    squash: getFrogSquashState({ progress, tuning }),
    rotation: getFrogRotation({ progress, tuning }),
    zIndex: getFrogZIndex({ progress, tuning })
  });
}

function applyActorMotion({ actor, state }) {
  actor.style?.setProperty?.("--frog-x", `${state.routePoint.x}px`);
  actor.style?.setProperty?.("--frog-y", `${state.routePoint.y}px`);
  actor.style?.setProperty?.("--frog-route-scale", String(state.routeScale));
  actor.style?.setProperty?.("--frog-squash-x", String(state.squash.scaleX));
  actor.style?.setProperty?.("--frog-squash-y", String(state.squash.scaleY));
  actor.style?.setProperty?.("--frog-rotation", `${state.rotation}deg`);
  if (actor.style?.getPropertyValue?.("--frog-z-index") !== String(state.zIndex)) {
    actor.style?.setProperty?.("--frog-z-index", String(state.zIndex));
  }
}

function addTimelineLabels(timeline, tuning) {
  Object.entries(createTimelineLabels(tuning)).forEach(([name, progress]) => {
    timeline.addLabel?.(name, progress);
  });
}

function createTimelineLabels(tuning) {
  return {
    standing: 0,
    anticipation: tuning.phases.standingEnd,
    takeoff: tuning.phases.anticipationEnd,
    apex: tuning.phases.jumpEnd,
    styleBlend: tuning.phases.realFallEnd,
    sketchFall: tuning.phases.styleBlendEnd,
    landing: tuning.phases.sketchFallEnd,
    settled: tuning.phases.landingEnd
  };
}

function hasDependencies(values) {
  return Boolean(
    values.scene &&
    values.actor &&
    values.poseController &&
    typeof values.getGeometry === "function" &&
    typeof values.gsapInstance?.timeline === "function" &&
    typeof values.ScrollTriggerPlugin?.create === "function"
  );
}

function createInertTimeline(error = null, errorType = null) {
  return {
    initialized: false,
    error,
    errorType,
    refresh() {
      return false;
    },
    getProgress() {
      return 0;
    },
    destroy() {}
  };
}
