import { getFrogPoseAssets } from "./frogAssetManifest.js";
import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

const STATE_ATTRIBUTES = ["data-frog-pose", "data-frog-style", "data-frog-motion"];
const STYLE_NAMES = [
  "--frog-x",
  "--frog-y",
  "--frog-route-scale",
  "--frog-rotation",
  "--frog-squash-x",
  "--frog-squash-y",
  "--frog-z-index",
  "--frog-actor-size",
  "--frog-clip-offset-y"
];
const LAYER_STYLE_NAMES = [
  "--frog-layer-x-percent",
  "--frog-layer-y-percent",
  "--frog-layer-scale",
  "--frog-layer-rotate",
  "--frog-layer-flip-x",
  "--frog-layer-flip-y",
  "--frog-layer-clip-right",
  "--frog-layer-clip-left",
  "opacity"
];

export function initFrogActor({ actor, sketchActor, viewport, realLayer, sketchLayer, tuning = FROG_SCROLL_TUNING } = {}) {
  if (!actor || !viewport || !realLayer || !sketchLayer) {
    return createInertActor();
  }

  const initialState = captureState({ actor, realLayer, sketchLayer });
  const sketchActorState = sketchActor ? {
    attributes: captureAttributes(sketchActor, STATE_ATTRIBUTES),
    styles: captureStyles(sketchActor, STYLE_NAMES)
  } : null;
  let destroyed = false;

  return {
    getElements() {
      return Object.freeze({ actor, viewport, realLayer, sketchLayer });
    },
    applyInitialState({ startPoint } = {}) {
      if (destroyed) {
        return false;
      }

      applyStandingAssets({ realLayer, sketchLayer, tuning });
      applyActorState({ actor, startPoint });
      return true;
    },
    clearMotionState() {
      if (destroyed) {
        return false;
      }

      STYLE_NAMES.forEach((name) => actor.style?.removeProperty?.(name));
      STYLE_NAMES.forEach((name) => sketchActor?.style?.removeProperty?.(name));
      realLayer.style?.removeProperty?.("opacity");
      sketchLayer.style?.removeProperty?.("opacity");
      realLayer.style?.removeProperty?.("--frog-layer-clip-right");
      sketchLayer.style?.removeProperty?.("--frog-layer-clip-left");
      return true;
    },
    destroy() {
      if (destroyed) {
        return;
      }

      restoreState({ actor, realLayer, sketchLayer, initialState });
      if (sketchActorState) {
        restoreAttributes(sketchActor, sketchActorState.attributes);
        restoreStyles(sketchActor, sketchActorState.styles);
      }
      destroyed = true;
    }
  };
}

function applyStandingAssets({ realLayer, sketchLayer, tuning }) {
  const assets = getFrogPoseAssets({ pose: "standing", tuning });

  setAttribute(realLayer, "src", assets.real.url);
  setAttribute(sketchLayer, "src", assets.sketch.url);
  applyCorrection(realLayer, assets.real.correction);
  applyCorrection(sketchLayer, assets.sketch.correction);
  setStyle(realLayer, "opacity", "1");
  setStyle(sketchLayer, "opacity", "1");
  setStyle(realLayer, "--frog-layer-clip-right", "0%");
  setStyle(sketchLayer, "--frog-layer-clip-left", "100%");
}

function applyActorState({ actor, startPoint = {} }) {
  setAttribute(actor, "data-frog-pose", "standing");
  setAttribute(actor, "data-frog-style", "real");
  setAttribute(actor, "data-frog-motion", "full");
  setStyle(actor, "--frog-x", `${toNumber(startPoint.x)}px`);
  setStyle(actor, "--frog-y", `${toNumber(startPoint.y)}px`);
  setStyle(actor, "--frog-route-scale", "1");
  setStyle(actor, "--frog-rotation", "0deg");
  setStyle(actor, "--frog-squash-x", "1");
  setStyle(actor, "--frog-squash-y", "1");
}

function applyCorrection(layer, correction) {
  setStyle(layer, "--frog-layer-x-percent", `${correction.xPercent}%`);
  setStyle(layer, "--frog-layer-y-percent", `${correction.yPercent}%`);
  setStyle(layer, "--frog-layer-scale", String(correction.scale));
  setStyle(layer, "--frog-layer-rotate", `${correction.rotateDeg}deg`);
  setStyle(layer, "--frog-layer-flip-x", correction.flipX ? "-1" : "1");
  setStyle(layer, "--frog-layer-flip-y", correction.flipY ? "-1" : "1");
}

function captureState({ actor, realLayer, sketchLayer }) {
  return {
    actorAttributes: captureAttributes(actor, STATE_ATTRIBUTES),
    actorStyles: captureStyles(actor, STYLE_NAMES),
    realSource: captureAttribute(realLayer, "src"),
    sketchSource: captureAttribute(sketchLayer, "src"),
    realStyles: captureStyles(realLayer, LAYER_STYLE_NAMES),
    sketchStyles: captureStyles(sketchLayer, LAYER_STYLE_NAMES)
  };
}

function restoreState({ actor, realLayer, sketchLayer, initialState }) {
  restoreAttributes(actor, initialState.actorAttributes);
  restoreStyles(actor, initialState.actorStyles);
  restoreAttribute(realLayer, "src", initialState.realSource);
  restoreAttribute(sketchLayer, "src", initialState.sketchSource);
  restoreStyles(realLayer, initialState.realStyles);
  restoreStyles(sketchLayer, initialState.sketchStyles);
}

function captureAttributes(element, names) {
  return names.map((name) => captureAttribute(element, name));
}

function captureAttribute(element, name) {
  return {
    name,
    present: element.hasAttribute?.(name) === true,
    value: element.getAttribute?.(name) || ""
  };
}

function restoreAttributes(element, entries) {
  entries.forEach((entry) => restoreAttribute(element, entry.name, entry));
}

function restoreAttribute(element, name, entry) {
  if (entry.present) {
    setAttribute(element, name, entry.value);
    return;
  }

  element.removeAttribute?.(name);
}

function captureStyles(element, names) {
  return names.map((name) => ({
    name,
    value: element.style?.getPropertyValue?.(name) || ""
  }));
}

function restoreStyles(element, entries) {
  entries.forEach((entry) => {
    if (entry.value) {
      setStyle(element, entry.name, entry.value);
      return;
    }

    element.style?.removeProperty?.(entry.name);
  });
}

function setAttribute(element, name, value) {
  element.setAttribute?.(name, value);
}

function setStyle(element, name, value) {
  element.style?.setProperty?.(name, value);
}

function toNumber(value) {
  return Number.isFinite(value) ? value : 0;
}

function createInertActor() {
  return {
    getElements() {
      return Object.freeze({ actor: null, viewport: null, realLayer: null, sketchLayer: null });
    },
    applyInitialState() {
      return false;
    },
    clearMotionState() {
      return false;
    },
    destroy() {}
  };
}
