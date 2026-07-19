import { clampFrogProgress } from "./frogProgressMap.js";
import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

const QUERY = "(prefers-reduced-motion: reduce)";

export function initFrogReducedMotion({ windowObject, onChange } = {}) {
  const mediaQuery = windowObject?.matchMedia?.(QUERY) || null;
  let destroyed = false;
  let reduced = mediaQuery?.matches === true;

  function handleChange(event) {
    if (destroyed || event.matches === reduced) {
      return;
    }

    reduced = event.matches === true;
    onChange?.({ reducedMotion: reduced });
  }

  mediaQuery?.addEventListener?.("change", handleChange);

  return {
    isReduced() {
      return reduced;
    },
    destroy() {
      if (destroyed) {
        return;
      }

      destroyed = true;
      mediaQuery?.removeEventListener?.("change", handleChange);
    }
  };
}

export function initReducedMotionTrigger({
  scene,
  getGeometry,
  applyState,
  onStateChange,
  ScrollTriggerPlugin,
  tuning = FROG_SCROLL_TUNING
} = {}) {
  if (!scene || typeof getGeometry !== "function" || typeof ScrollTriggerPlugin?.create !== "function") {
    return createInertTrigger();
  }

  let geometry = getGeometry();
  let destroyed = false;
  let progress = 0;
  let trigger = null;

  try {
    trigger = ScrollTriggerPlugin.create({
      trigger: scene,
      start: tuning.scrollTrigger.start,
      end: tuning.scrollTrigger.end,
      pin: false,
      invalidateOnRefresh: true,
      onRefreshInit() {
        if (!destroyed) {
          geometry = getGeometry();
        }
      },
      onUpdate(self) {
        render(self.progress);
      }
    });
  } catch (error) {
    return createInertTrigger(error);
  }

  render(trigger.progress ?? 0);

  return {
    initialized: true,
    error: null,
    refresh() {
      if (destroyed) {
        return false;
      }
      trigger.refresh?.();
      render(trigger.progress ?? progress);
      return true;
    },
    getProgress() {
      return progress;
    },
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      trigger.kill?.();
      trigger = null;
      geometry = null;
    }
  };

  function render(value) {
    if (destroyed || !geometry) {
      return;
    }

    progress = clampFrogProgress({ progress: value });
    const isLanding = progress >= geometry.boundaryProgress;
    const state = Object.freeze({
      progress,
      phase: isLanding ? "final-hold" : "standing",
      pose: "standing",
      style: isLanding ? "sketch" : "real",
      styleBlend: isLanding ? 1 : 0,
      realOpacity: isLanding ? 0 : 1,
      sketchOpacity: isLanding ? 1 : 0,
      routePoint: isLanding ? geometry.route.landing : geometry.route.start,
      routeScale: 1,
      squash: Object.freeze({ scaleX: 1, scaleY: 1 }),
      rotation: 0,
      zIndex: isLanding ? tuning.zIndexByPhase.finalHold : tuning.zIndexByPhase.standing
    });

    applyState?.(state);
    onStateChange?.(state);
  }
}

function createInertTrigger(error = null) {
  return {
    initialized: false,
    error,
    refresh() {
      return false;
    },
    getProgress() {
      return 0;
    },
    destroy() {}
  };
}
