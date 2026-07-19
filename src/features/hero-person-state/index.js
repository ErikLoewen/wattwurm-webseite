if (typeof document !== "undefined" && import.meta.env?.SSR !== true) {
  import("./hero-person-state.css");
}

import {
  DEFAULT_HERO_PERSON_STATE_CONFIG
} from "./scripts/heroPersonStateConfig.js";
import {
  initHeroPersonImageState
} from "./scripts/heroPersonImageState.js";
import {
  initHeroPersonOverlapBinding
} from "./scripts/heroPersonOverlapBinding.js";

export function initHeroPersonState({
  root,
  overlapHooks,
  config = {}
} = {}) {
  const featureConfig = createConfig(config);
  const image = root?.querySelector?.(featureConfig.imageSelector) || null;
  const targetElement = root?.querySelector?.(featureConfig.targetSelector) || null;
  const imageState = initHeroPersonImageState({
    image,
    standingImageUrl: featureConfig.standingImageUrl,
    fallenImageUrl: featureConfig.fallenImageUrl,
    standingTimeline: featureConfig.standingTimeline,
    fallenTimeline: featureConfig.fallenTimeline
  });
  const overlapBinding = initHeroPersonOverlapBinding({
    root,
    overlapHooks,
    targetElement,
    imageState,
    config: featureConfig
  });

  return {
    refresh() {
      return overlapBinding.refresh();
    },
    getState() {
      return imageState.getState();
    },
    destroy() {
      overlapBinding.destroy();
      imageState.destroy();
    }
  };
}

function createConfig(config) {
  return {
    ...DEFAULT_HERO_PERSON_STATE_CONFIG,
    ...config,
    sourceBindings: config.sourceBindings || DEFAULT_HERO_PERSON_STATE_CONFIG.sourceBindings
  };
}
