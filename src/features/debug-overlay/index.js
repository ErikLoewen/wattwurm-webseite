import "./debug-overlay.css";

import { createDebugOverlayElement } from "./scripts/createDebugOverlayElement.js";
import { bindDebugOverlayKeyboard } from "./scripts/bindDebugOverlayKeyboard.js";
import { createDebugFpsMonitor } from "./scripts/debugFpsMonitor.js";
import { createDebugFrameGraph } from "./scripts/debugFrameGraph.js";
import { createDebugStatsView } from "./scripts/debugStatsView.js";
import { createDebugDetailsView } from "./scripts/debugDetailsView.js";
import { createDebugWarningsState } from "./scripts/debugWarningsState.js";
import { createDebugWarningsView } from "./scripts/debugWarningsView.js";
import { createDebugVisualLayerElement } from "./scripts/createDebugVisualLayerElement.js";
import { initDebugVisualOverlay } from "./scripts/debugVisualOverlay.js";
import { createDebugOverlayState } from "./scripts/debugOverlayState.js";
import { createDebugEditableHighlights } from "./scripts/debugEditableHighlights.js";

export function initDebugOverlay({
  spatial,
  overlapHooks,
  obstacleTextFlow
} = {}) {
  const overlayElement = createDebugOverlayElement();
  const visualLayerElement = createDebugVisualLayerElement();
  const overlayState = createDebugOverlayState();
  const statsView = createDebugStatsView({
    fields: overlayElement.fields
  });
  const warningsView = createDebugWarningsView({
    fields: overlayElement.warningFields
  });
  const detailsView = createDebugDetailsView({
    summaryFields: overlayElement.detailsSummaryFields,
    textFields: overlayElement.detailsTextFields
  });
  const frameGraph = createDebugFrameGraph({
    canvas: overlayElement.graphCanvas
  });
  const fpsMonitor = createDebugFpsMonitor({
    requestAnimationFrame: getRequestAnimationFrame(),
    cancelAnimationFrame: getCancelAnimationFrame(),
    now: getNow,
    onFrame() {
      renderFrame();
    }
  });
  const warningsState = createDebugWarningsState({
    now: getNow
  });
  const visualOverlay = initDebugVisualOverlay({
    layerElement: visualLayerElement,
    controlInputs: overlayElement.controlInputs,
    legendList: overlayElement.legend,
    now: getNow,
    onToggle() {
      renderFrame({
        forceText: true,
        forceVisual: true
      });
    }
  });
  const editableHighlights = createDebugEditableHighlights();

  let destroyed = false;
  let lastStatsRenderAtMs = 0;
  let lastVisualRenderAtMs = 0;
  let latestMetrics = readSpatialMetrics(spatial);
  let latestDebugSnapshot = readSpatialDebugSnapshot(spatial);
  let latestOverlapDebugSnapshot = readOverlapDebugSnapshot(overlapHooks);
  let latestTextFlowDebugSnapshot = readTextFlowDebugSnapshot(obstacleTextFlow);
  let latestWarnings = warningsState.update({
    fps: fpsMonitor.getSnapshot(),
    spatialMetrics: latestMetrics
  });
  let unsubscribeMetrics = subscribeToSpatialMetrics(spatial, (metrics) => {
    latestMetrics = metrics;

    if (overlayState.isVisible()) {
      renderFrame({
        forceText: true,
        forceVisual: true
      });
    }
  });
  const keyboardBinding = bindDebugOverlayKeyboard({
    toggle
  });

  renderFrame({
    forceText: true,
    forceGraph: true
  });

  return {
    show,
    hide,
    toggle,
    isVisible,
    update,
    destroy
  };

  function show() {
    if (destroyed) {
      return;
    }

    if (!overlayState.show()) {
      return;
    }

    overlayElement.root.hidden = false;
    overlayElement.framePanel.hidden = false;
    overlayElement.root.dataset.visible = "true";
    overlayElement.framePanel.dataset.visible = "true";
    editableHighlights.enable();
    fpsMonitor.start();
    renderFrame({
      forceText: true,
      forceGraph: true,
      forceVisual: true
    });
  }

  function hide() {
    if (destroyed) {
      return;
    }

    if (!overlayState.hide()) {
      return;
    }

    overlayElement.root.hidden = true;
    overlayElement.framePanel.hidden = true;
    delete overlayElement.root.dataset.visible;
    delete overlayElement.framePanel.dataset.visible;
    fpsMonitor.stop();
    editableHighlights.disable();
    obstacleTextFlow?.renderDebug?.({
      enabled: false
    });
    visualOverlay.hide();
  }

  function toggle() {
    if (overlayState.isVisible()) {
      hide();
      return false;
    }

    show();
    return true;
  }

  function isVisible() {
    return overlayState.isVisible();
  }

  function update() {
    if (destroyed) {
      return null;
    }

    latestMetrics = readSpatialMetrics(spatial, latestMetrics);
    latestDebugSnapshot = readSpatialDebugSnapshot(spatial, latestDebugSnapshot);
    latestOverlapDebugSnapshot = readOverlapDebugSnapshot(
      overlapHooks,
      latestOverlapDebugSnapshot
    );
    latestTextFlowDebugSnapshot = readTextFlowDebugSnapshot(
      obstacleTextFlow,
      latestTextFlowDebugSnapshot
    );
    return renderFrame({
      forceText: true,
      forceGraph: true,
      forceVisual: true
    });
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    destroyed = true;
    unsubscribeMetrics();
    unsubscribeMetrics = function noop() {};
    keyboardBinding.destroy();
    fpsMonitor.destroy();
    editableHighlights.destroy();
    obstacleTextFlow?.renderDebug?.({
      enabled: false
    });
    visualOverlay.destroy();
    frameGraph.destroy();
    overlayElement.framePanel.remove();
    overlayElement.root.remove();
  }

  function renderFrame({
    forceText = false,
    forceGraph = false,
    forceVisual = false
  } = {}) {
    latestMetrics = readSpatialMetrics(spatial, latestMetrics);
    latestDebugSnapshot = readSpatialDebugSnapshot(spatial, latestDebugSnapshot);
    latestOverlapDebugSnapshot = readOverlapDebugSnapshot(
      overlapHooks,
      latestOverlapDebugSnapshot
    );
    latestTextFlowDebugSnapshot = readTextFlowDebugSnapshot(
      obstacleTextFlow,
      latestTextFlowDebugSnapshot
    );

    const fpsSnapshot = fpsMonitor.getSnapshot();
    latestWarnings = warningsState.update({
      fps: fpsSnapshot,
      spatialMetrics: latestMetrics
    });
    const now = getNow();

    if (forceText || shouldRenderStats(now)) {
      warningsView.render(latestWarnings);
      statsView.render({
        fps: fpsSnapshot,
        spatialMetrics: latestMetrics
      });
      detailsView.render({
        spatialMetrics: latestMetrics,
        spatialDebugSnapshot: latestDebugSnapshot,
        overlapDebugSnapshot: latestOverlapDebugSnapshot,
        textFlowDebugSnapshot: latestTextFlowDebugSnapshot?.textFlow || null
      });
      lastStatsRenderAtMs = now;
    }

    if (forceVisual || shouldRenderVisual(now)) {
      visualOverlay.render({
        overlayVisible: overlayState.isVisible(),
        spatialMetrics: latestMetrics,
        spatialDebugSnapshot: latestDebugSnapshot,
        overlapDebugSnapshot: latestOverlapDebugSnapshot,
        textFlowDebug: obstacleTextFlow,
        force: forceVisual
      });
      lastVisualRenderAtMs = now;
    }

    if (overlayState.isVisible()) {
      editableHighlights.update({
        spatialMetrics: latestMetrics,
        spatialDebugSnapshot: latestDebugSnapshot
      });
    }

    if (forceGraph || overlayState.isVisible()) {
      frameGraph.render(fpsSnapshot);
    }

    return {
      fps: fpsSnapshot,
      warnings: latestWarnings,
      spatialMetrics: latestMetrics,
      spatialDebugSnapshot: latestDebugSnapshot,
      overlapDebugSnapshot: latestOverlapDebugSnapshot,
      textFlowDebugSnapshot: latestTextFlowDebugSnapshot
    };
  }

  function shouldRenderStats(now) {
    return now - lastStatsRenderAtMs >= 125;
  }

  function shouldRenderVisual(now) {
    return now - lastVisualRenderAtMs >= 100;
  }
}

function readSpatialMetrics(spatial, fallbackMetrics = makeEmptyMetrics()) {
  if (typeof spatial?.getMetrics !== "function") {
    return fallbackMetrics;
  }

  return spatial.getMetrics();
}

function subscribeToSpatialMetrics(spatial, listener) {
  if (typeof spatial?.subscribeMetrics !== "function") {
    return function unsubscribe() {};
  }

  return spatial.subscribeMetrics(listener);
}

function readOverlapDebugSnapshot(overlapHooks, fallbackSnapshot = null) {
  if (typeof overlapHooks?.getDebugSnapshot !== "function") {
    return fallbackSnapshot;
  }

  return overlapHooks.getDebugSnapshot();
}

function readSpatialDebugSnapshot(spatial, fallbackSnapshot = null) {
  if (typeof spatial?.getDebugSnapshot !== "function") {
    return fallbackSnapshot;
  }

  return spatial.getDebugSnapshot();
}

function readTextFlowDebugSnapshot(obstacleTextFlow, fallbackSnapshot = null) {
  if (typeof obstacleTextFlow?.getDebugSnapshot !== "function") {
    return fallbackSnapshot;
  }

  return obstacleTextFlow.getDebugSnapshot();
}

function getRequestAnimationFrame() {
  const targetWindow = globalThis.window;

  if (typeof targetWindow?.requestAnimationFrame === "function") {
    return targetWindow.requestAnimationFrame.bind(targetWindow);
  }

  return function requestFrame(callback) {
    return setTimeout(() => {
      callback(getNow());
    }, 16);
  };
}

function getCancelAnimationFrame() {
  const targetWindow = globalThis.window;

  if (typeof targetWindow?.cancelAnimationFrame === "function") {
    return targetWindow.cancelAnimationFrame.bind(targetWindow);
  }

  return clearTimeout;
}

function getNow() {
  if (typeof globalThis.window?.performance?.now === "function") {
    return globalThis.window.performance.now();
  }

  return Date.now();
}

function makeEmptyMetrics() {
  return {
    flushCount: 0,
    scheduledFlushCount: 0,
    lastFlushDurationMs: 0,
    lastDirtyItemCount: 0,
    lastDirtyItemIds: [],
    rectReadCount: 0,
    invalidRectCount: 0,
    ruleCheckCount: 0,
    pairCheckCount: 0,
    relationEnterCount: 0,
    relationUpdateCount: 0,
    relationLeaveCount: 0,
    lastUpdatedAt: 0
  };
}
