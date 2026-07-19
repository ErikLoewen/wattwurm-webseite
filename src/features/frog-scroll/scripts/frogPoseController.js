import { getFrogPoseAssets } from "./frogAssetManifest.js";
import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

export function initFrogPoseController({ actor, actors = [actor], realLayer, sketchLayer, tuning = FROG_SCROLL_TUNING } = {}) {
  if (!actor || !realLayer || !sketchLayer) {
    return createInertController();
  }

  let currentPose = null;
  let destroyed = false;

  return {
    setPose({ pose } = {}) {
      if (destroyed || pose === currentPose) {
        return false;
      }

      const assets = getFrogPoseAssets({ pose, tuning });

      if (!assets) {
        return false;
      }

      applyLayerAsset({ layer: realLayer, asset: assets.real });
      applyLayerAsset({ layer: sketchLayer, asset: assets.sketch });
      actors.forEach((element) => element?.setAttribute?.("data-frog-pose", pose));
      currentPose = pose;
      return true;
    },
    getPose() {
      return currentPose;
    },
    destroy() {
      destroyed = true;
      currentPose = null;
    }
  };
}

function applyLayerAsset({ layer, asset }) {
  if (layer.getAttribute?.("src") !== asset.url) {
    layer.setAttribute?.("src", asset.url);
  }

  layer.style?.setProperty?.("--frog-layer-x-percent", `${asset.correction.xPercent}%`);
  layer.style?.setProperty?.("--frog-layer-y-percent", `${asset.correction.yPercent}%`);
  layer.style?.setProperty?.("--frog-layer-scale", String(asset.correction.scale));
  layer.style?.setProperty?.("--frog-layer-rotate", `${asset.correction.rotateDeg}deg`);
  layer.style?.setProperty?.("--frog-layer-flip-x", asset.correction.flipX ? "-1" : "1");
  layer.style?.setProperty?.("--frog-layer-flip-y", asset.correction.flipY ? "-1" : "1");
}

function createInertController() {
  return {
    setPose() {
      return false;
    },
    getPose() {
      return null;
    },
    destroy() {}
  };
}
