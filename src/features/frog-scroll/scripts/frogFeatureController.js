import { discoverFrogScene } from "./discoverFrogScene.js";
import { initFrogActor } from "./createFrogActor.js";
import {
  getFrogAssetUrls,
  getFrogPoseAssets,
  validateFrogAssetManifest
} from "./frogAssetManifest.js";
import { initFrogPoseController } from "./frogPoseController.js";
import { getFrogRouteGeometry, getFrogRouteProfile } from "./frogRouteGeometry.js";
import { applyFrogLayerOpacities } from "./frogStyleBlend.js";
import { initFrogTimeline } from "./buildFrogTimeline.js";
import { initFrogAssetPreloader } from "./preloadFrogAssets.js";
import {
  initFrogReducedMotion,
  initReducedMotionTrigger
} from "./frogReducedMotion.js";
import { initFrogDiagnostics } from "./frogDiagnostics.js";
import {
  claimFrogScene,
  initFrogLifecycle,
  releaseFrogScene
} from "./frogLifecycle.js";
import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";
import { validateFrogScrollTuning } from "../config/validateFrogScrollTuning.js";
import { FROG_HANDOFF_TUNING } from "../../frog-handoff/config/frogHandoffTuning.js";

export function initFrogScrollFeature({
  root,
  windowObject,
  ImageConstructor,
  gsapInstance,
  ScrollTriggerPlugin,
  assetManifest,
  tuning = FROG_SCROLL_TUNING
} = {}) {
  const discovery = discoverFrogScene({ root });
  const diagnostics = initFrogDiagnostics();

  if (!discovery.valid) {
    discovery.errors.forEach((detail) => diagnostics.add({ code: "missing-dom", detail }));
    diagnostics.setLifecycle("inert");
    return createInertFeature({ diagnostics });
  }

  const elements = discovery.elements;
  const owner = {};

  if (!claimFrogScene({ scene: elements.scene, owner })) {
    diagnostics.add({ code: "duplicate-initialization" });
    diagnostics.setLifecycle("duplicate");
    return createInertFeature({ diagnostics });
  }

  const tuningValidation = validateFrogScrollTuning({ tuning });
  if (!tuningValidation.valid) {
    diagnostics.add({ code: "invalid-configuration", detail: tuningValidation.errors });
    diagnostics.setLifecycle("inert");
    releaseFrogScene({ scene: elements.scene, owner });
    return createInertFeature({ diagnostics });
  }

  const resolvedManifest = assetManifest || createManifestSnapshot(tuning);
  const validation = validateFrogAssetManifest({ manifest: resolvedManifest });

  if (!validation.valid) {
    diagnostics.add({ code: "invalid-manifest", detail: validation.errors });
    diagnostics.setLifecycle("inert");
    releaseFrogScene({ scene: elements.scene, owner });
    return createInertFeature({ diagnostics });
  }

  const actorController = initFrogActor({ ...elements, tuning });
  const motionActor = createSyncedActor(elements);
  const poseController = initFrogPoseController({ ...elements, actors: [elements.actor, elements.sketchActor], tuning });
  let motionController = null;
  let mediaController = null;
  let lifecycle = null;
  let publicState = createInitialState(tuning);
  let currentReducedMotion = false;
  const preloader = initFrogAssetPreloader({
    assetUrls: getManifestUrls(resolvedManifest),
    ImageConstructor,
    onFailure(url) {
      if (!lifecycle?.isDestroyed()) {
        diagnostics.add({ code: "preload-failure", detail: url });
      }
    }
  });
  preloader.start();

  mediaController = initFrogReducedMotion({
    windowObject,
    onChange({ reducedMotion }) {
      if (!lifecycle?.isDestroyed()) {
        setMotionMode(reducedMotion);
      }
    }
  });

  lifecycle = initFrogLifecycle({
    scene: elements.scene,
    owner,
    diagnostics,
    removeMediaListener() {
      mediaController?.destroy();
    },
    destroyMotion,
    destroyPreloader() {
      preloader.destroy();
    },
    destroyPose() {
      poseController.destroy();
    },
    destroyActor() {
      actorController.destroy();
    },
    clearReferences() {
      motionController = null;
      mediaController = null;
    }
  });

  diagnostics.setLifecycle("active");
  setMotionMode(mediaController.isReduced());

  return {
    refresh() {
      if (lifecycle.isDestroyed()) {
        diagnostics.add({ code: "post-destroy-operation", detail: "refresh" });
        return false;
      }

      return motionController?.refresh() === true;
    },
    getState() {
      return createStateSnapshot({
        ...publicState,
        destroyed: lifecycle.isDestroyed(),
        preloadStatus: preloader.getStatus(),
        diagnostics: diagnostics.getSnapshot()
      });
    },
    destroy() {
      lifecycle.destroy();
    }
  };

  function setMotionMode(reducedMotion) {
    if (lifecycle?.isDestroyed() || (motionController && reducedMotion === currentReducedMotion)) {
      return false;
    }

    destroyMotion();
    actorController.clearMotionState();
    currentReducedMotion = reducedMotion;
    diagnostics.setReducedMotion(reducedMotion);
    diagnostics.add({ code: "reduced-motion-mode", detail: reducedMotion });
    motionController = reducedMotion ? createReducedController() : createFullController();
    return motionController.initialized === true;
  }

  function createFullController() {
    elements.actor.setAttribute?.("data-frog-motion", "full");
    const controller = initFrogTimeline({
      ...elements,
      actor: motionActor,
      poseController,
      getGeometry: readRoute,
      onStateChange(nextState) {
        updatePublicState(nextState, false);
      },
      gsapInstance,
      ScrollTriggerPlugin,
      getScrollEnd() {
        return getLargeFrogScrollEnd({ elements, tuning: FROG_HANDOFF_TUNING });
      },
      tuning
    });

    if (!controller.initialized) {
      diagnostics.add({
        code: controller.errorType === "timeline" ? "timeline-creation-failure" : "scroll-trigger-creation-failure",
        detail: controller.error?.message || null
      });
    }

    return controller;
  }

  function createReducedController() {
    elements.actor.setAttribute?.("data-frog-motion", "reduced");
    const controller = initReducedMotionTrigger({
      scene: elements.scene,
      getGeometry: readStaticGeometry,
      applyState: applyReducedState,
      onStateChange(nextState) {
        updatePublicState(nextState, true);
      },
      ScrollTriggerPlugin,
      tuning
    });

    if (!controller.initialized) {
      diagnostics.add({
        code: "scroll-trigger-creation-failure",
        detail: controller.error?.message || null
      });
    }

    return controller;
  }

  function readRoute() {
    return readRouteGeometry({ elements, windowObject, tuning });
  }

  function readStaticGeometry() {
    const route = readRoute();
    const sceneHeight = readRect(elements.scene).height;
    const heroHeight = readRect(elements.hero).height;
    const viewportHeight = finiteOrZero(windowObject?.innerHeight);
    const scrollDistance = Math.max(1, sceneHeight - viewportHeight);

    return Object.freeze({
      route,
      boundaryProgress: Math.min(1, Math.max(0, heroHeight / scrollDistance))
    });
  }

  function applyReducedState(state) {
    poseController.setPose({ pose: "standing" });
    applyFrogLayerOpacities({
      realLayer: elements.realLayer,
      sketchLayer: elements.sketchLayer,
      blend: state.styleBlend
    });
    applyActorState({ actor: motionActor, state });
    elements.actor.setAttribute?.("data-frog-style", state.style);
  }

  function updatePublicState(nextState, reducedMotion) {
    publicState = {
      initialized: true,
      destroyed: false,
      reducedMotion,
      ...nextState
    };
  }

  function destroyMotion() {
    motionController?.destroy();
    motionController = null;
  }
}

export function getLargeFrogScrollEnd({ elements, tuning = FROG_HANDOFF_TUNING } = {}) {
  const handoffTop = Number.isFinite(elements?.landingSection?.offsetTop)
    ? elements.landingSection.offsetTop
    : readRect(elements?.hero).height;
  const distance = handoffTop + tuning.handoff.preHorizontalHoldPx -
    tuning.handoff.largeFrogCompletionBufferPx;
  return `+=${Math.max(1, distance)}`;
}

function readRouteGeometry({ elements, windowObject, tuning }) {
  const profile = getFrogRouteProfile({
    viewportWidth: windowObject?.innerWidth,
    viewportHeight: windowObject?.innerHeight,
    tuning
  });
  elements.actor.style?.setProperty?.("--frog-actor-size", tuning.actor.size[profile.name]);
  elements.sketchActor.style?.setProperty?.("--frog-actor-size", tuning.actor.size[profile.name]);
  elements.actor.style?.setProperty?.("--frog-clip-offset-y", "0px");
  elements.sketchActor.style?.setProperty?.("--frog-clip-offset-y", `${readRect(elements.hero).height}px`);
  return getFrogRouteGeometry({
    sceneRect: readRect(elements.scene),
    heroRect: readRect(elements.hero),
    landingRect: readRect(elements.landingSection),
    actorMetrics: readRect(elements.actor),
    viewport: {
      width: windowObject?.innerWidth,
      height: windowObject?.innerHeight
    },
    tuning
  });
}

function createSyncedActor({ actor, sketchActor }) {
  const actors = [actor, sketchActor].filter(Boolean);
  return {
    style: {
      setProperty(name, value) {
        actors.forEach((element) => element.style?.setProperty?.(name, value));
      },
      getPropertyValue(name) {
        return actor?.style?.getPropertyValue?.(name) || "";
      }
    },
    setAttribute(name, value) {
      actors.forEach((element) => element.setAttribute?.(name, value));
    }
  };
}

function applyActorState({ actor, state }) {
  actor.style?.setProperty?.("--frog-x", `${state.routePoint.x}px`);
  actor.style?.setProperty?.("--frog-y", `${state.routePoint.y}px`);
  actor.style?.setProperty?.("--frog-route-scale", "1");
  actor.style?.setProperty?.("--frog-squash-x", "1");
  actor.style?.setProperty?.("--frog-squash-y", "1");
  actor.style?.setProperty?.("--frog-rotation", "0deg");
  if (actor.style?.getPropertyValue?.("--frog-z-index") !== String(state.zIndex)) {
    actor.style?.setProperty?.("--frog-z-index", String(state.zIndex));
  }
}

function readRect(element) {
  const rect = element?.getBoundingClientRect?.() || {};
  return {
    width: finiteOrZero(rect.width),
    height: finiteOrZero(rect.height)
  };
}

function finiteOrZero(value) {
  return Number.isFinite(value) ? value : 0;
}

function createManifestSnapshot(tuning) {
  return Object.fromEntries(["standing", "jumping", "falling"].map((pose) => {
    return [pose, getFrogPoseAssets({ pose, tuning })];
  }));
}

function getManifestUrls(manifest) {
  const urls = ["standing", "jumping", "falling"].flatMap((pose) => {
    return [manifest[pose].real.url, manifest[pose].sketch.url];
  });
  return urls.length === 6 ? urls : getFrogAssetUrls();
}

function createInitialState(tuning = FROG_SCROLL_TUNING) {
  return {
    initialized: true,
    destroyed: false,
    reducedMotion: false,
    progress: 0,
    phase: "standing",
    pose: "standing",
    style: "real",
    styleBlend: 0,
    realOpacity: 1,
    sketchOpacity: 0,
    routePoint: Object.freeze({ x: 0, y: 0 }),
    routeScale: 1,
    squash: Object.freeze({ scaleX: 1, scaleY: 1 }),
    rotation: 0,
    zIndex: tuning.zIndexByPhase.standing
  };
}

function createStateSnapshot(state) {
  return Object.freeze({
    ...state,
    routePoint: Object.freeze({ ...state.routePoint }),
    squash: Object.freeze({ ...state.squash }),
    preloadStatus: Object.freeze({ ...state.preloadStatus }),
    diagnostics: Object.freeze({
      ...state.diagnostics,
      entries: Object.freeze(state.diagnostics.entries.map((entry) => Object.freeze({ ...entry })))
    })
  });
}

function createInertFeature({ diagnostics }) {
  const state = {
    ...createInitialState(),
    initialized: false,
    preloadStatus: Object.freeze({})
  };

  return {
    refresh() {
      return false;
    },
    getState() {
      return createStateSnapshot({
        ...state,
        diagnostics: diagnostics.getSnapshot()
      });
    },
    destroy() {
      state.destroyed = true;
      diagnostics.setLifecycle("destroyed");
    }
  };
}
