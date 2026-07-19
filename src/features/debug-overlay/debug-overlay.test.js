import assert from "node:assert/strict";
import {
  readFileSync
} from "node:fs";
import {
  after,
  before,
  test
} from "node:test";
import {
  URL
} from "node:url";

import { createServer } from "vite";

import { createDebugDetailsView } from "./scripts/debugDetailsView.js";
import { createDebugEditableHighlights } from "./scripts/debugEditableHighlights.js";
import { createDebugFpsMonitor } from "./scripts/debugFpsMonitor.js";
import { createDebugFrameGraph } from "./scripts/debugFrameGraph.js";
import { createDebugStatsView } from "./scripts/debugStatsView.js";
import { createDebugVisualLayerElement } from "./scripts/createDebugVisualLayerElement.js";
import { initDebugVisualOverlay } from "./scripts/debugVisualOverlay.js";
import { createDebugWarningsState } from "./scripts/debugWarningsState.js";
import { createDebugWarningsView } from "./scripts/debugWarningsView.js";
import { initSpatial } from "../../core/spatial/index.js";
import { initOverlapHooks } from "../overlap-hooks/index.js";

let viteServer = null;

before(async () => {
  viteServer = await createServer({
    appType: "custom",
    logLevel: "error",
    server: {
      hmr: false,
      middlewareMode: true
    }
  });
});

after(async () => {
  if (viteServer) {
    await viteServer.close();
  }
});

test("init returns public api and creates hidden overlay DOM", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document }) => {
    const debugOverlay = featureModule.initDebugOverlay({
      spatial: makeSpatial()
    });
    const framePanelElement = findBodyChildByData(document, "debugOverlayFramePanel");
    const overlayElement = findBodyChildByData(document, "debugOverlay");
    const visualLayerElement = findBodyChildByData(document, "debugOverlayVisualLayer");
    const editableLayerElement = findBodyChildByData(document, "debugEditableLayer");

    assert.equal(typeof debugOverlay.show, "function");
    assert.equal(typeof debugOverlay.hide, "function");
    assert.equal(typeof debugOverlay.toggle, "function");
    assert.equal(typeof debugOverlay.isVisible, "function");
    assert.equal(typeof debugOverlay.update, "function");
    assert.equal(typeof debugOverlay.destroy, "function");
    assert.equal(framePanelElement.dataset.debugOverlayFramePanel, "true");
    assert.equal(framePanelElement.children[0].dataset.debugOverlayGraph, "true");
    assert.equal(overlayElement.dataset.debugOverlay, "true");
    assert.equal(visualLayerElement.dataset.debugOverlayVisualLayer, "true");
    assert.equal(editableLayerElement.dataset.debugEditableLayer, "true");
    assert.equal(framePanelElement.hidden, true);
    assert.equal(overlayElement.hidden, true);
    assert.equal(visualLayerElement.hidden, true);
    assert.equal(editableLayerElement.hidden, true);
    assert.equal(debugOverlay.isVisible(), false);

    debugOverlay.destroy();
  });
});

test("show, hide, and toggle update overlay visibility", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document, window }) => {
    const debugOverlay = featureModule.initDebugOverlay({
      spatial: makeSpatial()
    });
    const framePanelElement = findBodyChildByData(document, "debugOverlayFramePanel");
    const overlayElement = findBodyChildByData(document, "debugOverlay");

    debugOverlay.show();

    assert.equal(framePanelElement.hidden, false);
    assert.equal(overlayElement.hidden, false);
    assert.equal(debugOverlay.isVisible(), true);
    assert.equal(document.documentElement.dataset.debugOverlay, "true");
    assert.equal(window.getPendingFrameCount(), 1);

    debugOverlay.hide();

    assert.equal(framePanelElement.hidden, true);
    assert.equal(overlayElement.hidden, true);
    assert.equal(debugOverlay.isVisible(), false);
    assert.equal(document.documentElement.dataset.debugOverlay, undefined);
    assert.equal(window.getPendingFrameCount(), 0);

    assert.equal(debugOverlay.toggle(), true);
    assert.equal(debugOverlay.isVisible(), true);
    assert.equal(document.documentElement.dataset.debugOverlay, "true");
    assert.equal(debugOverlay.toggle(), false);
    assert.equal(debugOverlay.isVisible(), false);
    assert.equal(document.documentElement.dataset.debugOverlay, undefined);

    debugOverlay.destroy();
  });
});

test("keyboard shortcut toggles overlay", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document, window }) => {
    const debugOverlay = featureModule.initDebugOverlay({
      spatial: makeSpatial()
    });
    const overlayElement = findBodyChildByData(document, "debugOverlay");

    window.dispatchKeyDown({
      ctrlKey: true,
      shiftKey: true,
      key: "d"
    });

    assert.equal(overlayElement.hidden, false);
    assert.equal(debugOverlay.isVisible(), true);

    window.dispatchKeyDown({
      ctrlKey: true,
      shiftKey: true,
      key: "D"
    });

    assert.equal(overlayElement.hidden, true);
    assert.equal(debugOverlay.isVisible(), false);

    debugOverlay.destroy();
  });
});

test("destroy removes overlay DOM and stops frame work", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document, window }) => {
    const spatial = makeSpatial();
    const debugOverlay = featureModule.initDebugOverlay({
      spatial
    });
    const editableLayerElement = findBodyChildByData(document, "debugEditableLayer");

    assert.equal(window.getListenerCount("keydown"), 1);
    assert.equal(spatial.getMetricsListenerCount(), 1);

    debugOverlay.show();
    assert.equal(window.getPendingFrameCount(), 1);
    assert.equal(editableLayerElement.hidden, false);

    debugOverlay.destroy();

    assert.equal(document.body.children.length, 0);
    assert.equal(document.documentElement.dataset.debugOverlay, undefined);
    assert.equal(window.getPendingFrameCount(), 0);
    assert.equal(window.getListenerCount("keydown"), 0);
    assert.equal(spatial.getMetricsListenerCount(), 0);
  });
});

test("editable highlights add labels and states only while overlay is visible", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document }) => {
    const firstEditable = makeEditableElement({
      kind: "text",
      localId: "1",
      selected: true,
      text: "Primary heading"
    });
    const secondEditable = makeEditableElement({
      kind: "shape",
      localId: "2",
      text: "Card"
    });

    document.body.append(firstEditable, secondEditable);

    const debugOverlay = featureModule.initDebugOverlay({
      spatial: makeSpatial({
        lastDirtyItemIds: ["editable:2"],
        snapshotItems: [
          {
            id: "editable:1",
            roles: ["editable-element", "xor-text"],
            enabled: true,
            hasRect: true,
            rect: {
              left: 10,
              top: 20,
              width: 40,
              height: 24
            },
            meta: {
              name: "Primary heading"
            }
          },
          {
            id: "editable:2",
            roles: ["editable-element"],
            enabled: true,
            hasRect: true,
            rect: {
              left: 64,
              top: 80,
              width: 60,
              height: 30
            },
            meta: {
              label: "Card"
            }
          }
        ]
      })
    });

    assert.equal(firstEditable.dataset.debugEditable, undefined);
    assert.equal(secondEditable.dataset.debugEditable, undefined);

    debugOverlay.show();
    debugOverlay.update();

    assert.equal(document.documentElement.dataset.debugOverlay, "true");
    assert.equal(firstEditable.dataset.debugEditable, "true");
    assert.equal(firstEditable.dataset.debugSelected, "true");
    assert.equal(firstEditable.dataset.debugDirty, undefined);
    assert.equal(secondEditable.dataset.debugEditable, "true");
    assert.equal(secondEditable.dataset.debugDirty, "true");
    assert.match(firstEditable.dataset.debugLabel, /editable:1/);
    assert.match(firstEditable.dataset.debugLabel, /text/);
    assert.match(firstEditable.dataset.debugLabel, /40x24/);
    assert.match(firstEditable.dataset.debugLabel, /selected/);
    assert.match(secondEditable.dataset.debugLabel, /editable:2/);
    assert.match(secondEditable.dataset.debugLabel, /60x30/);
    assert.match(secondEditable.dataset.debugLabel, /dirty/);
    assert.equal(findBodyChildByData(document, "debugEditableLayer").children.length, 2);

    debugOverlay.hide();

    assert.equal(document.documentElement.dataset.debugOverlay, undefined);
    assert.equal(firstEditable.dataset.debugEditable, undefined);
    assert.equal(firstEditable.dataset.debugLabel, undefined);
    assert.equal(secondEditable.dataset.debugEditable, undefined);
    assert.equal(secondEditable.dataset.debugDirty, undefined);

    debugOverlay.destroy();
  });
});

test("editable highlights include nested editable elements", async () => {
  await withFakeDom(async ({ document }) => {
    const container = new FakeElement("section");
    const nestedEditable = makeEditableElement({
      kind: "text",
      localId: "3",
      text: "Nested editable",
      rect: {
        left: 120,
        top: 140,
        width: 90,
        height: 28
      }
    });
    const highlights = createDebugEditableHighlights();

    container.append(nestedEditable);
    document.body.append(container);

    highlights.enable();
    highlights.update();

    assert.equal(nestedEditable.dataset.debugEditable, "true");
    assert.equal(highlights.getLayerElement().children.length, 1);
    assert.equal(
      highlights.getLayerElement().children[0].dataset.debugEditableBox,
      "editable:3"
    );

    highlights.destroy();
  });
});

test("editable highlight module falls back without spatial and cleans up", async () => {
  await withFakeDom(async ({ document }) => {
    const editable = makeEditableElement({
      kind: "text",
      localId: "9",
      text: "Fallback label"
    });
    const highlights = createDebugEditableHighlights();

    document.body.append(editable);

    highlights.enable();
    highlights.update();

    assert.equal(document.documentElement.dataset.debugOverlay, "true");
    assert.equal(editable.dataset.debugEditable, "true");
    assert.equal(editable.dataset.debugId, "editable:9");
    assert.match(editable.dataset.debugLabel, /Fallback label/);
    assert.equal(highlights.getLayerElement().children.length, 1);

    highlights.disable();

    assert.equal(document.documentElement.dataset.debugOverlay, undefined);
    assert.equal(editable.dataset.debugEditable, undefined);
    assert.equal(editable.dataset.debugLabel, undefined);

    highlights.destroy();
  });
});

test("editable highlight module handles missing editable elements", async () => {
  await withFakeDom(async ({ document }) => {
    const highlights = createDebugEditableHighlights();

    highlights.enable();

    const result = highlights.update();

    assert.deepEqual(result, []);
    assert.equal(document.documentElement.dataset.debugOverlay, "true");

    highlights.destroy();

    assert.equal(document.documentElement.dataset.debugOverlay, undefined);
  });
});

test("overlay still works when spatial metrics are missing", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document }) => {
    const debugOverlay = featureModule.initDebugOverlay({
      spatial: {}
    });
    const overlayElement = findBodyChildByData(document, "debugOverlay");

    debugOverlay.show();
    debugOverlay.update();

    assert.equal(overlayElement.hidden, false);
    assert.equal(debugOverlay.isVisible(), true);

    debugOverlay.destroy();
  });
});

test("visual layer show and hide work", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs();
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    refs.controlInputs.showRects.checked = true;
    refs.controlInputs.showRects.dispatchChange();

    visualOverlay.render({
      overlayVisible: true,
      spatialDebugSnapshot: makeVisualSnapshot(),
      spatialMetrics: {
        lastDirtyItemIds: ["editable:1"]
      },
      force: true
    });

    assert.equal(document.body.children[0].hidden, false);

    visualOverlay.hide();

    assert.equal(document.body.children[0].hidden, true);

    visualOverlay.destroy();
  });
});

test("text-flow debug visual uses existing overlay enable and disable", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document }) => {
    const renderCalls = [];
    const obstacleTextFlow = {
      getDebugSnapshot() {
        return {
          textFlow: {
            containers: [{
              containerId: "copy",
              sourceId: "copy-source",
              containerRect: {
                left: 10,
                top: 20,
                width: 100,
                height: 40
              },
              localSize: {
                width: 100,
                height: 40
              },
              typographySignature: "type",
              preparationRevision: 1,
              activeObstacleIds: ["hero"],
              generatedOutputCount: 0,
              routingIterationCount: 1,
              warnings: []
            }]
          }
        };
      },
      renderDebug(options) {
        renderCalls.push(options);

        return {
          changed: Boolean(options.enabled)
        };
      }
    };
    const debugOverlay = featureModule.initDebugOverlay({
      spatial: makeSpatial(),
      obstacleTextFlow
    });
    const overlayElement = findBodyChildByData(document, "debugOverlay");
    const textFlowToggle = findDescendantByDataset(
      overlayElement,
      "debugOverlayToggle",
      "showTextFlow"
    );

    textFlowToggle.checked = true;
    textFlowToggle.dispatchChange();
    debugOverlay.show();
    debugOverlay.update();

    assert.equal(renderCalls.at(-1).enabled, true);
    assert.equal(renderCalls.at(-1).hostElement.dataset.debugOverlayVisualLayer, "true");

    debugOverlay.hide();
    assert.equal(renderCalls.at(-1).enabled, false);

    debugOverlay.destroy();
  });
});

test("visual layer hide clears delegated text-flow debug geometry", async () => {
  await withFakeDom(async () => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showTextFlow: true
    });
    const renderCalls = [];
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });
    const textFlowDebug = {
      renderDebug(options) {
        renderCalls.push(options);

        return {
          changed: Boolean(options.enabled)
        };
      }
    };

    visualOverlay.render({
      overlayVisible: true,
      textFlowDebug,
      force: true
    });
    visualOverlay.hide();

    assert.equal(renderCalls.at(-1).enabled, false);
    assert.equal(renderCalls.at(-1).hostElement.dataset.debugOverlayVisualLayer, "true");

    visualOverlay.destroy();
  });
});

test("details view renders text-flow diagnostics", async () => {
  await withFakeDom(async () => {
    const refs = makeDetailsRefs();
    const detailsView = createDebugDetailsView(refs);

    detailsView.render({
      spatialMetrics: {},
      spatialDebugSnapshot: {
        items: []
      },
      textFlowDebugSnapshot: {
        containers: [{
          containerId: "copy",
          sourceId: "copy-source",
          containerRect: {
            left: 1,
            top: 2,
            width: 3,
            height: 4
          },
          localSize: {
            width: 3,
            height: 4
          },
          typographySignature: "type",
          preparationRevision: 2,
          activeObstacleIds: ["hero"],
          generatedOutputCount: 5,
          routingIterationCount: 6,
          lastInvalidationReason: "source-text-mutation",
          lastRenderReason: "source-text-mutation",
          warnings: [{
            type: "invalid-safety-distance"
          }]
        }]
      }
    });

    assert.match(refs.textFields.textFlowDiagnostics.textContent, /container: copy/);
    assert.match(refs.textFields.textFlowDiagnostics.textContent, /source: copy-source/);
    assert.match(refs.textFields.textFlowDiagnostics.textContent, /invalid-safety-distance/);
  });
});

test("rect draw receives snapshot data", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showRects: true,
      showLabels: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.render({
      overlayVisible: true,
      spatialDebugSnapshot: makeVisualSnapshot(),
      spatialMetrics: {
        lastDirtyItemIds: ["editable:1"]
      },
      force: true
    });

    const rectElement = document.body.children[0].children[0].children[0];

    assert.equal(rectElement.dataset.debugRectId, "editable:1");
    assert.equal(rectElement.dataset.dirty, "true");
    assert.equal(rectElement.style.transform, "translate(10px, 20px)");
    assert.equal(rectElement.style.width, "40px");
    assert.equal(rectElement.children[0].textContent, "editable:1");

    visualOverlay.destroy();
  });
});

test("overlap draw receives recent relation data", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showOverlaps: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.render({
      overlayVisible: true,
      spatialDebugSnapshot: {
        items: [],
        overlapPairs: [],
        lastRelationEvents: [{
          type: "relation-update",
          sourceId: "selection-box",
          targetId: "font-toolbar",
          overlapRect: {
            left: 5,
            top: 6,
            width: 20,
            height: 10
          }
        }]
      },
      force: true
    });

    const overlapElement = document.body.children[0].children[1].children[0];

    assert.equal(overlapElement.dataset.debugOverlap, "selection-box->font-toolbar");
    assert.equal(overlapElement.style.transform, "translate(5px, 6px)");
    assert.equal(overlapElement.children[0].textContent, "selection-box -> font-toolbar");

    visualOverlay.destroy();
  });
});

test("overlap hook visuals render sources, targets, hitboxes, and pairs", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showOverlapHooks: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.render({
      overlayVisible: true,
      overlapDebugSnapshot: makeOverlapDebugSnapshot(),
      force: true
    });

    const overlapHooksLayer = document.body.children[0].children[2];
    const sourceElement = overlapHooksLayer.children[0];
    const targetElement = overlapHooksLayer.children[1];
    const hitboxElement = overlapHooksLayer.children[2];
    const pairElement = overlapHooksLayer.children[3];

    assert.equal(sourceElement.dataset.debugOverlapKind, "source");
    assert.equal(sourceElement.dataset.debugOverlapSource, "hero-text");
    assert.equal(sourceElement.children[0].textContent, "source:hero-text");
    assert.equal(targetElement.dataset.debugOverlapKind, "target");
    assert.equal(targetElement.dataset.debugOverlapTarget, "hero-target");
    assert.equal(targetElement.dataset.debugOverlapHook, "hero-character");
    assert.equal(hitboxElement.dataset.debugOverlapKind, "hitbox");
    assert.equal(hitboxElement.dataset.debugOverlapTarget, "hero-hitbox");
    assert.equal(pairElement.dataset.debugOverlapHookPair, "source::target");
    assert.equal(pairElement.dataset.debugOverlapHandled, "false");
    assert.equal(pairElement.dataset.debugOverlapUnknownHook, "true");
    assert.match(pairElement.children[0].textContent, /hero-text -> hero-hitbox/);
    assert.match(pairElement.children[0].textContent, /hook:missing-hook/);
    assert.match(pairElement.children[0].textContent, /ratio:0\.50/);

    visualOverlay.destroy();
  });
});

test("disabled overlay hides overlap hook visuals", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showOverlapHooks: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.render({
      overlayVisible: true,
      overlapDebugSnapshot: makeOverlapDebugSnapshot(),
      force: true
    });
    visualOverlay.render({
      overlayVisible: false,
      overlapDebugSnapshot: makeOverlapDebugSnapshot(),
      force: true
    });

    assert.equal(document.body.children[0].hidden, true);
    assert.equal(document.body.children[0].children[2].children.length, 0);

    visualOverlay.destroy();
  });
});

test("overlap hook toggle clears only overlap hook visuals", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showRects: true,
      showOverlapHooks: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.render({
      overlayVisible: true,
      spatialDebugSnapshot: makeVisualSnapshot(),
      overlapDebugSnapshot: makeOverlapDebugSnapshot(),
      force: true
    });

    refs.controlInputs.showOverlapHooks.checked = false;
    refs.controlInputs.showOverlapHooks.dispatchChange();
    visualOverlay.render({
      overlayVisible: true,
      spatialDebugSnapshot: makeVisualSnapshot(),
      overlapDebugSnapshot: makeOverlapDebugSnapshot(),
      force: true
    });

    assert.equal(document.body.children[0].hidden, false);
    assert.equal(document.body.children[0].children[0].children.length, 1);
    assert.equal(document.body.children[0].children[2].children.length, 0);

    visualOverlay.destroy();
  });
});

test("overlap hook debug visuals use pointer-safe non-feature DOM", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showOverlapHooks: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.render({
      overlayVisible: true,
      overlapDebugSnapshot: makeOverlapDebugSnapshot(),
      force: true
    });

    const layer = document.body.children[0];
    const visualElement = layer.children[2].children[0];
    const css = readFileSync(
      new URL("./debug-overlay.css", import.meta.url),
      "utf8"
    );

    assert.equal(layer.classList.contains("debug-overlay-visual-layer"), true);
    assert.match(css, /\.debug-overlay-visual-layer\s*{[^}]*pointer-events:\s*none;/s);
    assert.equal(visualElement.classList.contains("editable-element"), false);
    assert.equal(visualElement.dataset.xorText, undefined);

    visualOverlay.destroy();
  });
});

test("overlap hook details render pair state and diagnostics", () => {
  const refs = makeDetailsRefs();
  const detailsView = createDebugDetailsView(refs);

  detailsView.render({
    spatialMetrics: {},
    spatialDebugSnapshot: null,
    overlapDebugSnapshot: makeOverlapDebugSnapshot()
  });

  assert.match(
    refs.textFields.overlapHookPairs.textContent,
    /hero-text -> hero-hitbox hook:missing-hook unknown-hook/
  );
  assert.match(refs.textFields.overlapHookPairs.textContent, /ratio:0\.50/);
  assert.match(refs.textFields.overlapHookDiagnostics.textContent, /total: 2/);
  assert.match(refs.textFields.overlapHookDiagnostics.textContent, /unknown-hook-id: 1/);
  assert.match(refs.textFields.overlapHookDiagnostics.textContent, /callback-error: 1/);
  assert.match(refs.textFields.overlapHookErrors.textContent, /enter missing-hook/);
});

test("debug visuals do not affect overlap callbacks", async () => {
  const featureModule = await loadModule("/src/features/debug-overlay/index.js");

  await withFakeDom(async ({ document }) => {
    const source = makeOverlapElement({
      attributes: {
        "data-overlap-source": "hero-text"
      },
      rect: {
        left: 0,
        top: 0,
        width: 20,
        height: 20
      }
    });
    const target = makeOverlapElement({
      rect: {
        left: 10,
        top: 0,
        width: 20,
        height: 20
      }
    });
    const root = makeOverlapElement({
      children: [source]
    });
    const spatial = initSpatial();
    const overlapHooks = initOverlapHooks({
      spatial,
      root
    });
    let enterCount = 0;

    overlapHooks.registerHook({
      id: "hero-character",
      onEnter() {
        enterCount += 1;
      }
    });
    overlapHooks.registerTarget({
      id: "hero-hitbox",
      hookId: "hero-character",
      element: target
    });
    spatial.flush();

    const debugOverlay = featureModule.initDebugOverlay({
      spatial,
      overlapHooks
    });
    const overlayElement = findBodyChildByData(document, "debugOverlay");
    const overlapHookToggle = findDescendantByDataset(
      overlayElement,
      "debugOverlayToggle",
      "showOverlapHooks"
    );

    overlapHookToggle.checked = true;
    overlapHookToggle.dispatchChange();
    debugOverlay.show();
    debugOverlay.update();
    spatial.flush();

    assert.equal(enterCount, 1);

    debugOverlay.destroy();
    overlapHooks.destroy();
    spatial.destroy();
  });
});

test("destroy removes visual layer", async () => {
  await withFakeDom(async ({ document }) => {
    const layerElement = createDebugVisualLayerElement();
    const refs = makeVisualOverlayRefs({
      showRects: true
    });
    const visualOverlay = initDebugVisualOverlay({
      layerElement,
      controlInputs: refs.controlInputs,
      legendList: refs.legendList,
      now() {
        return 100;
      }
    });

    visualOverlay.destroy();

    assert.equal(document.body.children.length, 0);
  });
});

test("details view renders item count, role counts, and relation events", () => {
  const refs = makeDetailsRefs();
  const detailsView = createDebugDetailsView(refs);

  detailsView.render({
    spatialMetrics: {
      lastDirtyItemIds: ["editable:1", "selection-box"]
    },
    spatialDebugSnapshot: {
      items: [
        {
          id: "editable:1",
          roles: ["editable-element", "xor-text"],
          enabled: true
        },
        {
          id: "selection-box",
          roles: ["selection-ui"],
          enabled: false
        }
      ],
      lastDirtyRoles: ["editable-element", "selection-ui"],
      lastInvalidRectIds: ["selection-box"],
      lastRelationEvents: [{
        type: "relation-enter",
        sourceId: "selection-box",
        targetId: "font-toolbar"
      }],
      overlapPairs: [{
        sourceId: "selection-box",
        targetId: "font-toolbar",
        overlapRect: {
          left: 10,
          top: 20,
          width: 30,
          height: 8
        }
      }]
    }
  });

  assert.equal(refs.summaryFields.itemCount.textContent, "2");
  assert.equal(refs.summaryFields.enabledItemCount.textContent, "1");
  assert.equal(refs.summaryFields.disabledItemCount.textContent, "1");
  assert.equal(
    refs.textFields.roleCounts.textContent,
    "editable-element: 1\nselection-ui: 1\nxor-text: 1"
  );
  assert.equal(
    refs.textFields.lastDirtyIds.textContent,
    "editable:1\nselection-box"
  );
  assert.equal(
    refs.textFields.relationEvents.textContent,
    "enter selection-box -> font-toolbar"
  );
  assert.equal(
    refs.textFields.overlapPairs.textContent,
    "selection-box -> font-toolbar @ 10,20 30x8"
  );
});

test("details view handles missing spatial gracefully", () => {
  const refs = makeDetailsRefs();
  const detailsView = createDebugDetailsView(refs);

  detailsView.render({
    spatialMetrics: {
      lastDirtyItemIds: []
    },
    spatialDebugSnapshot: null
  });

  assert.equal(refs.summaryFields.itemCount.textContent, "0");
  assert.equal(refs.summaryFields.enabledItemCount.textContent, "0");
  assert.equal(refs.summaryFields.disabledItemCount.textContent, "0");
  assert.equal(refs.textFields.roleCounts.textContent, "none");
  assert.equal(refs.textFields.lastDirtyIds.textContent, "none");
  assert.equal(refs.textFields.relationEvents.textContent, "none");
});

test("fps monitor stores recent frame samples", () => {
  const clock = createAnimationClock();
  const fpsMonitor = createDebugFpsMonitor({
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame,
    now: clock.now
  });

  fpsMonitor.start();
  clock.step(100);
  clock.step(116);
  clock.step(132);
  clock.step(182);

  const snapshot = fpsMonitor.getSnapshot();

  assert.equal(snapshot.samples.length, 3);
  assert.equal(snapshot.currentFrameTimeMs, 50);
  assert.equal(Math.round(snapshot.averageFps), 37);
  assert.equal(snapshot.worstFrameTimeMs, 50);

  fpsMonitor.destroy();
});

test("stats view renders provided fps and spatial metrics", () => {
  const fields = makeFieldMap();
  const statsView = createDebugStatsView({
    fields
  });

  statsView.render({
    fps: {
      currentFps: 58.82,
      currentFrameTimeMs: 17.01,
      averageFps: 54.19,
      worstFrameTimeMs: 29.45
    },
    spatialMetrics: {
      flushCount: 7,
      lastDirtyItemCount: 3,
      rectReadCount: 11,
      invalidRectCount: 1,
      ruleCheckCount: 14,
      pairCheckCount: 9,
      relationEnterCount: 2,
      relationUpdateCount: 5,
      relationLeaveCount: 1
    }
  });

  assert.equal(fields.currentFps.textContent, "58.8");
  assert.equal(fields.currentFrameTime.textContent, "17.0 ms");
  assert.equal(fields.averageFps.textContent, "54.2");
  assert.equal(fields.worstFrameTime.textContent, "29.4 ms");
  assert.equal(fields.flushCount.textContent, "7");
  assert.equal(fields.dirtyItemCount.textContent, "3");
  assert.equal(fields.rectReadCount.textContent, "11");
  assert.equal(fields.invalidRectCount.textContent, "1");
  assert.equal(fields.ruleCheckCount.textContent, "14");
  assert.equal(fields.pairCheckCount.textContent, "9");
  assert.equal(fields.relationEnterCount.textContent, "2");
  assert.equal(fields.relationUpdateCount.textContent, "5");
  assert.equal(fields.relationLeaveCount.textContent, "1");
});

test("slow frame is detected", () => {
  const warningsState = createDebugWarningsState({
    now() {
      return 120;
    }
  });

  const warnings = warningsState.update({
    fps: {
      currentFrameTimeMs: 20,
      lastSampleAtMs: 110,
      samples: [10, 20]
    },
    spatialMetrics: {}
  });

  assert.equal(warnings.frameSeverity, "warn");
  assert.equal(warnings.frameWarning, "warn 20.0 ms");
  assert.equal(warnings.lastSpikeAtMs, 110);
});

test("worst frame is calculated", () => {
  const warningsState = createDebugWarningsState();
  const warnings = warningsState.update({
    fps: {
      currentFrameTimeMs: 15,
      lastSampleAtMs: 0,
      samples: [12, 18, 55, 22]
    },
    spatialMetrics: {}
  });

  assert.equal(warnings.worstSpikeFrameTimeMs, 55);
  assert.equal(warnings.worstSpikeSeverity, "severe");
});

test("slow flush warning is rendered", () => {
  const refs = makeWarningRefs();
  const warningsView = createDebugWarningsView({
    fields: refs
  });

  warningsView.render({
    frameWarning: "warn 20.0 ms",
    frameSeverity: "warn",
    lastSpikeAtMs: 110,
    worstSpikeFrameTimeMs: 55,
    worstSpikeSeverity: "severe",
    lastSlowFlushDurationMs: 9.2,
    flushSeverity: "severe",
    lastHeavyReason: "flush 9.2 ms"
  });

  assert.equal(refs.frameWarning.textContent, "warn 20.0 ms");
  assert.equal(refs.frameWarning.dataset.debugSeverity, "warn");
  assert.equal(refs.lastSpikeAt.textContent, "t+110.0 ms");
  assert.equal(refs.worstSpike120.textContent, "55.0 ms (severe)");
  assert.equal(refs.lastSlowFlush.textContent, "9.2 ms");
  assert.equal(refs.lastSlowFlush.dataset.debugSeverity, "severe");
  assert.equal(refs.heavyReason.textContent, "flush 9.2 ms");
});

test("graph marks slow samples", () => {
  const operations = [];
  const context = {
    fillStyle: "",
    clearRect() {},
    fillRect(x, y, width, height) {
      operations.push({
        fillStyle: this.fillStyle,
        x,
        y,
        width,
        height
      });
    }
  };
  const graph = createDebugFrameGraph({
    canvas: {
      width: 120,
      height: 40,
      getContext() {
        return context;
      }
    }
  });

  const summary = graph.render({
    samples: [10, 20, 40, 60]
  });

  assert.equal(summary.slowSampleCount, 3);
  assert.equal(summary.worstSeverity, "severe");
  assert.equal(operations.some((operation) => {
    return operation.fillStyle === "#ffd166";
  }), true);
  assert.equal(operations.some((operation) => {
    return operation.fillStyle === "#ff8f4f";
  }), true);
  assert.equal(operations.some((operation) => {
    return operation.fillStyle === "#ff4f87";
  }), true);
});

test("missing metrics do not crash warnings", () => {
  const warningsState = createDebugWarningsState();
  const refs = makeWarningRefs();
  const warningsView = createDebugWarningsView({
    fields: refs
  });

  const warnings = warningsState.update({
    fps: {},
    spatialMetrics: null
  });

  warningsView.render(warnings);

  assert.equal(refs.frameWarning.textContent, "none");
  assert.equal(refs.lastSlowFlush.textContent, "none");
  assert.equal(refs.heavyReason.textContent, "none");
});

async function loadModule(modulePath) {
  return viteServer.ssrLoadModule(modulePath);
}

async function withFakeDom(run) {
  const savedGlobals = saveGlobals();
  const document = new FakeDocument();
  const window = createFakeWindow();

  globalThis.document = document;
  globalThis.window = window;
  globalThis.Element = FakeElement;

  try {
    return await run({
      document,
      window
    });
  } finally {
    restoreGlobals(savedGlobals);
  }
}

function findBodyChildByData(document, key) {
  return document.body.children.find((child) => {
    return child?.dataset?.[key] === "true";
  });
}

function findDescendantByDataset(element, key, value) {
  if (element?.dataset?.[key] === value) {
    return element;
  }

  for (const child of element?.children || []) {
    const match = findDescendantByDataset(child, key, value);

    if (match) {
      return match;
    }
  }

  return null;
}

function makeSpatial({
  lastDirtyItemIds = ["editable:1"],
  metrics: metricPatch = {},
  snapshotItems,
  lastDirtyRoles = ["editable-element"],
  lastRelationEvents = [],
  overlapPairs = []
} = {}) {
  let metrics = {
    flushCount: 4,
    lastDirtyItemCount: 2,
    rectReadCount: 5,
    invalidRectCount: 0,
    ruleCheckCount: 8,
    pairCheckCount: 6,
    relationEnterCount: 1,
    relationUpdateCount: 3,
    relationLeaveCount: 1,
    ...metricPatch
  };
  const listeners = new Set();
  const items = Array.isArray(snapshotItems) && snapshotItems.length
    ? snapshotItems
    : [{
      id: "editable:1",
      roles: ["editable-element", "xor-text"],
      enabled: true,
      hasRect: true,
      rect: {
        left: 10,
        top: 20,
        width: 40,
        height: 24
      },
      meta: null
    }];

  return {
    getMetrics() {
      return {
        scheduledFlushCount: 0,
        lastFlushDurationMs: 0,
        lastDirtyItemIds,
        lastUpdatedAt: 0,
        ...metrics
      };
    },
    getDebugSnapshot() {
      return {
        items,
        metrics: this.getMetrics(),
        lastDirtyRoles,
        lastInvalidRectIds: [],
        lastRelationEvents,
        overlapPairs
      };
    },
    subscribeMetrics(listener) {
      listeners.add(listener);

      return function unsubscribe() {
        listeners.delete(listener);
      };
    },
    emitMetrics(nextMetrics) {
      metrics = {
        ...metrics,
        ...nextMetrics
      };

      listeners.forEach((listener) => {
        listener(this.getMetrics());
      });
    },
    getMetricsListenerCount() {
      return listeners.size;
    }
  };
}

function makeFieldMap() {
  return {
    currentFps: makeTextNode(),
    currentFrameTime: makeTextNode(),
    averageFps: makeTextNode(),
    worstFrameTime: makeTextNode(),
    flushCount: makeTextNode(),
    dirtyItemCount: makeTextNode(),
    rectReadCount: makeTextNode(),
    invalidRectCount: makeTextNode(),
    ruleCheckCount: makeTextNode(),
    pairCheckCount: makeTextNode(),
    relationEnterCount: makeTextNode(),
    relationUpdateCount: makeTextNode(),
    relationLeaveCount: makeTextNode()
  };
}

function makeVisualOverlayRefs(options = {}) {
  const controlInputs = {
    showRects: new FakeElement("input"),
    showOverlaps: new FakeElement("input"),
    showOverlapHooks: new FakeElement("input"),
    showTextFlow: new FakeElement("input"),
    showLabels: new FakeElement("input")
  };

  controlInputs.showRects.checked = Boolean(options.showRects);
  controlInputs.showOverlaps.checked = Boolean(options.showOverlaps);
  controlInputs.showOverlapHooks.checked = Boolean(options.showOverlapHooks);
  controlInputs.showTextFlow.checked = Boolean(options.showTextFlow);
  controlInputs.showLabels.checked = Boolean(options.showLabels);

  return {
    controlInputs,
    legendList: new FakeElement("ul")
  };
}

function makeVisualSnapshot() {
  return {
    items: [{
      id: "editable:1",
      roles: ["editable-element", "xor-text"],
      enabled: true,
      rect: {
        left: 10,
        top: 20,
        width: 40,
        height: 24
      }
    }],
    overlapPairs: [],
    lastRelationEvents: []
  };
}

function makeOverlapDebugSnapshot() {
  return {
    sources: [{
      id: "hero-text",
      itemId: "overlap-source:hero-text",
      rect: {
        left: 0,
        top: 0,
        width: 20,
        height: 20
      },
      enabled: true,
      hasRect: true,
      origin: "dom"
    }],
    targets: [
      {
        id: "hero-target",
        itemId: "overlap-target:hero-target",
        hookId: "hero-character",
        rect: {
          left: 24,
          top: 0,
          width: 20,
          height: 20
        },
        enabled: true,
        hasRect: true,
        origin: "dom",
        isHitbox: false
      },
      {
        id: "hero-hitbox",
        itemId: "overlap-target:hero-hitbox",
        hookId: "missing-hook",
        rect: {
          left: 10,
          top: 0,
          width: 20,
          height: 20
        },
        enabled: true,
        hasRect: true,
        origin: "manual",
        isHitbox: true
      }
    ],
    pairs: [{
      key: "source::target",
      sourceId: "hero-text",
      targetId: "hero-hitbox",
      hookId: "missing-hook",
      sourceItemId: "overlap-source:hero-text",
      targetItemId: "overlap-target:hero-hitbox",
      state: "inside-unhandled",
      handled: false,
      unknownHook: true,
      lastPhase: "enter",
      sourceRect: {
        left: 0,
        top: 0,
        width: 20,
        height: 20
      },
      targetRect: {
        left: 10,
        top: 0,
        width: 20,
        height: 20
      },
      overlapRect: {
        left: 10,
        top: 0,
        width: 10,
        height: 20
      },
      overlapRatio: 0.5
    }],
    hookIds: ["hero-character"],
    diagnostics: {
      count: 2,
      invalidIdCount: 0,
      duplicateSourceIdCount: 0,
      duplicateTargetIdCount: 0,
      unknownHookCount: 1,
      duplicateHookRegistrationCount: 0,
      callbackErrorCount: 1
    },
    recentCallbackErrors: [{
      hookId: "missing-hook",
      phase: "enter",
      sourceId: "hero-text",
      targetId: "hero-hitbox",
      errorMessage: "broken callback"
    }]
  };
}

function makeDetailsRefs() {
  return {
    summaryFields: {
      itemCount: makeTextNode(),
      enabledItemCount: makeTextNode(),
      disabledItemCount: makeTextNode()
    },
    textFields: {
      roleCounts: makeTextNode(),
      lastDirtyIds: makeTextNode(),
      lastDirtyRoles: makeTextNode(),
      lastInvalidRectIds: makeTextNode(),
      overlapPairs: makeTextNode(),
      relationEvents: makeTextNode(),
      overlapHookPairs: makeTextNode(),
      overlapHookDiagnostics: makeTextNode(),
      overlapHookErrors: makeTextNode(),
      textFlowDiagnostics: makeTextNode()
    }
  };
}

function makeWarningRefs() {
  return {
    frameWarning: makeTextNode(),
    lastSpikeAt: makeTextNode(),
    worstSpike120: makeTextNode(),
    lastSlowFlush: makeTextNode(),
    heavyReason: makeTextNode()
  };
}

function makeTextNode() {
  return {
    dataset: {},
    textContent: ""
  };
}

function createAnimationClock() {
  const pendingFrames = new Map();

  let nextFrameId = 1;
  let currentNow = 0;

  return {
    requestAnimationFrame(callback) {
      const frameId = nextFrameId;

      nextFrameId += 1;
      pendingFrames.set(frameId, callback);

      return frameId;
    },
    cancelAnimationFrame(frameId) {
      pendingFrames.delete(frameId);
    },
    now() {
      return currentNow;
    },
    getPendingFrameCount() {
      return pendingFrames.size;
    },
    step(timestamp) {
      const nextEntry = pendingFrames.entries().next();

      if (nextEntry.done) {
        return;
      }

      currentNow = timestamp;
      pendingFrames.delete(nextEntry.value[0]);
      nextEntry.value[1](timestamp);
    }
  };
}

function createFakeWindow() {
  const clock = createAnimationClock();
  const listeners = new Map();

  return {
    performance: {
      now: clock.now
    },
    addEventListener(type, listener) {
      const nextListeners = listeners.get(type) || new Set();

      nextListeners.add(listener);
      listeners.set(type, nextListeners);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    requestAnimationFrame: clock.requestAnimationFrame,
    cancelAnimationFrame: clock.cancelAnimationFrame,
    dispatchKeyDown(event = {}) {
      const nextEvent = {
        altKey: false,
        ctrlKey: false,
        defaultPrevented: false,
        key: "",
        metaKey: false,
        repeat: false,
        shiftKey: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        ...event
      };

      listeners.get("keydown")?.forEach((listener) => {
        listener(nextEvent);
      });

      return nextEvent;
    },
    getPendingFrameCount() {
      return clock.getPendingFrameCount();
    },
    getListenerCount(type) {
      return listeners.get(type)?.size || 0;
    }
  };
}

function saveGlobals() {
  return {
    document: globalThis.document,
    window: globalThis.window,
    Element: globalThis.Element
  };
}

function restoreGlobals(savedGlobals) {
  restoreGlobal("document", savedGlobals.document);
  restoreGlobal("window", savedGlobals.window);
  restoreGlobal("Element", savedGlobals.Element);
}

function restoreGlobal(key, value) {
  if (value === undefined) {
    delete globalThis[key];
    return;
  }

  globalThis[key] = value;
}

class FakeDocument {
  constructor() {
    this.documentElement = new FakeElement("html");
    this.body = new FakeElement("body");
    this.documentElement.append(this.body);
  }

  createElement(tagName) {
    if (String(tagName).toLowerCase() === "canvas") {
      return new FakeCanvasElement();
    }

    return new FakeElement(tagName);
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName).toUpperCase();
    this.attributes = {};
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.hidden = false;
    this.listeners = new Map();
    this.textContent = "";
    this.style = makeStyle();
    this.classList = makeClassList();
  }

  append(...children) {
    children.forEach((child) => {
      this.children.push(child);
      child.parentNode = this;
      child.parentElement = this;
    });
  }

  prepend(...children) {
    children.slice().reverse().forEach((child) => {
      this.children.unshift(child);
      child.parentNode = this;
      child.parentElement = this;
    });
  }

  prepend(...children) {
    children.slice().reverse().forEach((child) => {
      this.children.unshift(child);
      child.parentNode = this;
      child.parentElement = this;
    });
  }

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || new Set();

    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatchChange() {
    this.listeners.get("change")?.forEach((listener) => {
      listener({
        currentTarget: this,
        target: this
      });
    });
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  hasAttribute(name) {
    return Object.hasOwn(this.attributes, name);
  }

  matches(selector) {
    return matchesAttributeSelector(this, selector);
  }

  querySelectorAll(selector) {
    return collectMatchingDescendants(this, selector);
  }

  remove() {
    if (!this.parentNode) {
      return;
    }

    this.parentNode.children = this.parentNode.children.filter((child) => {
      return child !== this;
    });
    this.parentNode = null;
    this.parentElement = null;
  }
}

class FakeCanvasElement extends FakeElement {
  constructor() {
    super("canvas");
    this.width = 0;
    this.height = 0;
    this.context = {
      fillStyle: "",
      clearRect() {},
      fillRect() {}
    };
  }

  getContext() {
    return this.context;
  }
}

function makeClassList() {
  const classNames = new Set();

  return {
    add(...names) {
      names.forEach((name) => {
        classNames.add(name);
      });
    },
    remove(...names) {
      names.forEach((name) => {
        classNames.delete(name);
      });
    },
    contains(name) {
      return classNames.has(name);
    }
  };
}

function makeStyle() {
  return {
    setProperty(name, value) {
      this[name] = value;
    },
    getPropertyValue(name) {
      return this[name] || "";
    }
  };
}

function makeEditableElement({
  kind = "text",
  localId = "1",
  selected = false,
  text = "",
  rect = {
    left: 10,
    top: 20,
    width: 40,
    height: 24
  }
} = {}) {
  const element = new FakeElement("div");

  element.classList.add("editable-element");
  element.dataset.editableKind = kind;
  element.dataset.spatialLocalId = localId;
  element.textContent = text;
  element.getBoundingClientRect = function getBoundingClientRect() {
    return rect;
  };

  if (selected) {
    element.classList.add("is-selected");
  }

  return element;
}

function makeOverlapElement({
  attributes = {},
  children = [],
  rect = {
    left: 0,
    top: 0,
    width: 10,
    height: 10
  }
} = {}) {
  const element = new FakeElement("div");

  element.attributes = {
    ...attributes
  };
  element.dataset = {
    ...attributesToDataset(attributes)
  };
  element.getBoundingClientRect = function getBoundingClientRect() {
    return {
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height
    };
  };
  element.append(...children);

  return element;
}

function collectMatchingDescendants(element, selector) {
  const matches = [];

  element.children.forEach((child) => {
    if (matchesAttributeSelector(child, selector)) {
      matches.push(child);
    }

    matches.push(...collectMatchingDescendants(child, selector));
  });

  return matches;
}

function matchesAttributeSelector(element, selector) {
  const attributeName = selector.match(/^\[([^\]]+)\]$/)?.[1];

  return Boolean(attributeName && element.hasAttribute(attributeName));
}

function attributesToDataset(attributes) {
  return Object.fromEntries(
    Object.entries(attributes).map(([name, value]) => {
      return [
        name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
          return letter.toUpperCase();
        }),
        value
      ];
    })
  );
}
