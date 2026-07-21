import { FROG_HANDOFF_TUNING } from "../../frog-handoff/config/frogHandoffTuning.js";
import { buildEditorialFrogHop } from "./buildEditorialFrogHop.js";
import { discoverEditorialFrog } from "./discoverEditorialFrog.js";
import { initEditorialFrogController } from "./editorialFrogController.js";

const OWNER = Symbol("editorialFrogOwner");

export function initEditorialFrog({
  root,
  track,
  gsapInstance,
  horizontalState,
  tuning = FROG_HANDOFF_TUNING
} = {}) {
  if (!root || root[OWNER]) return createInertApi("duplicate-or-missing-root");
  const frog = discoverEditorialFrog({ track });
  if (!frog.valid) return createInertApi(frog.error);

  root[OWNER] = frog;
  applyTuning({ position: frog.position, tuning });
  const controller = initEditorialFrogController({
    tuning,
    renderWorld(x) {
      gsapInstance?.set?.(frog.position, { x });
    },
    resetHop() {
      gsapInstance?.set?.(frog.actor, { clearProps: "transform" });
    },
    createHop({ direction, onHorizontalProgress, onLanding, onComplete }) {
      return buildEditorialFrogHop({
        actor: frog.actor,
        gsapInstance,
        tuning,
        direction,
        onHorizontalProgress,
        onLanding,
        onComplete
      });
    }
  });
  const unsubscribe = horizontalState?.subscribe?.(controller.updateHorizontal) || (() => {});
  controller.refresh({
    nextHorizontalState: horizontalState?.getState?.(),
    frogWidth: readFrogWidth(frog.position)
  });
  let destroyed = false;

  return {
    prepareRefresh() {
      if (destroyed) return false;
      return controller.prepareRefresh();
    },
    refresh() {
      if (destroyed) return false;
      return controller.refresh({
        nextHorizontalState: horizontalState?.getState?.(),
        frogWidth: readFrogWidth(frog.position)
      });
    },
    destroy() {
      if (destroyed) return false;
      destroyed = true;
      unsubscribe();
      controller.destroy();
      gsapInstance?.set?.(frog.actor, { clearProps: "transform" });
      gsapInstance?.set?.(frog.position, { clearProps: "transform" });
      clearTuning(frog.position);
      delete root[OWNER];
      return true;
    },
    getState: controller.getState
  };
}

function readFrogWidth(position) {
  return Math.max(0, position?.getBoundingClientRect?.().width || position?.offsetWidth || 0);
}

function applyTuning({ position, tuning }) {
  position.style.setProperty("--editorial-frog-width", tuning.frogVisual.width);
  position.style.setProperty(
    "--editorial-frog-bottom",
    `${tuning.frogWorld.baselineBottomPx}px`
  );
}

function clearTuning(position) {
  position.style.removeProperty?.("--editorial-frog-width");
  position.style.removeProperty?.("--editorial-frog-bottom");
}

function createInertApi(error) {
  return {
    refresh() {
      return false;
    },
    destroy() {
      return false;
    },
    getState() {
      return Object.freeze({ state: "inactive", error, destroyed: false });
    }
  };
}
