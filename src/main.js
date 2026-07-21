import { initSpatial } from "./core/spatial/index.js";
import { initEditableElementsFeature } from "./features/editable-elements/index.js";
import { initXorRendering } from "./features/XOR-rendering/index.js";
import { initFontControls } from "./features/font-controls/index.js";
import { initDebugOverlay } from "./features/debug-overlay/index.js";
import { initOverlapHooks } from "./features/overlap-hooks/index.js";
import { initHeroPersonState } from "./features/hero-person-state/index.js";
import { initObstacleTextFlow } from "./features/obstacle-text-flow/index.js";
import { initFrogScroll } from "./features/frog-scroll/index.js";
import { initEditorialScroll } from "./features/editorial-scroll/index.js";

const root = document.querySelector("[data-editable-root]");
const frogScene = document.querySelector("[data-frog-scene]");
const spatial = initSpatial();

const editableElementsFeature = initEditableElementsFeature({
  spatial
});

const xorRendering = initXorRendering({
  root,
  editableElements: editableElementsFeature.getEditableElements(),
  selectionBox: editableElementsFeature.selectionBox,
  selectionElement: editableElementsFeature.selectionElement,
  spatial
});

const fontControls = initFontControls({
  selectionElement: editableElementsFeature.selectionElement,
  selectionBox: editableElementsFeature.selectionBox,
  xorRendering,
  spatial
});
const overlapHooks = initOverlapHooks({
  spatial,
  root,
  window,
  document
});
const obstacleTextFlow = initObstacleTextFlow({
  root,
  spatial,
  window,
  document
});
const heroPersonState = initHeroPersonState({
  root,
  overlapHooks
});
const frogScroll = initFrogScroll({
  root: frogScene
});
const editorialScroll = initEditorialScroll({
  root: document.querySelector("[data-editorial-scroll]")
});
const debugOverlay = initDebugOverlay({
  spatial,
  overlapHooks,
  obstacleTextFlow
});

export {
  spatial,
  editableElementsFeature,
  xorRendering,
  fontControls,
  debugOverlay,
  overlapHooks,
  heroPersonState,
  obstacleTextFlow,
  frogScroll,
  editorialScroll
};
