import assert from "node:assert/strict";
import test from "node:test";

import {
  initObstacleTextFlow
} from "../index.js";
import {
  makeDocument,
  makeElement,
  makePretextAdapter,
  makeSpatial,
  makeTextNode,
  makeWindow
} from "./fixtures/textFlowTestDom.js";

test("diagnostics expose per-container text-flow debug data", () => {
  const context = makeContext();
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();

  const containerDiagnostics = textFlow.getDiagnostics().containers[0];

  assert.equal(containerDiagnostics.containerId, "copy");
  assert.equal(containerDiagnostics.sourceId, "copy-source");
  assert.equal(containerDiagnostics.containerRect.width, 200);
  assert.equal(containerDiagnostics.localSize.width, 200);
  assert.equal(typeof containerDiagnostics.typographySignature, "string");
  assert.equal(containerDiagnostics.preparationRevision, 1);
  assert.equal(containerDiagnostics.activeObstacleCount, 1);
  assert.deepEqual(containerDiagnostics.activeObstacleIds, ["hero"]);
  assert.equal(containerDiagnostics.safetyDistances.container, 8);
  assert.equal(containerDiagnostics.safetyDistances.obstacles.hero, 4);
  assert.equal(containerDiagnostics.localObstacleRectangles.hero.left, 42);
  assert.equal(containerDiagnostics.blockedIntervalsByLineBand.length, 1);
  assert.equal(containerDiagnostics.selectedFreeSlots.length, 1);
  assert.equal(containerDiagnostics.generatedOutputCount, 2);
  assert.equal(containerDiagnostics.routingIterationCount, 1);
  assert.equal(containerDiagnostics.lastInvalidationReason, "initial");
  assert.equal(containerDiagnostics.warnings.length, 0);

  textFlow.destroy();
});

test("debug render creates feature-owned non-interactive geometry and cleans up", () => {
  const context = makeContext();
  const textFlow = initObstacleTextFlow(context);
  const host = makeElement();

  context.spatial.flushScheduled();
  textFlow.renderDebug({
    enabled: true,
    hostElement: host,
    showLabels: true
  });

  const debugRoot = host.querySelectorAll("[data-obstacle-text-flow-debug='true']")[0];

  assert.equal(debugRoot.getAttribute("data-obstacle-text-flow-generated"), "debug-layer");
  assert.equal(debugRoot.getAttribute("aria-hidden"), "true");
  assert.equal(host.querySelectorAll("[data-obstacle-text-flow-debug-geometry='true']").length > 0, true);
  assert.equal(host.querySelectorAll(".editable-element").length, 0);
  assert.deepEqual(context.spatial.registeredItems.filter((item) => {
    return item.element === debugRoot;
  }), []);

  textFlow.renderDebug({
    enabled: false
  });
  assert.equal(host.querySelectorAll("[data-obstacle-text-flow-debug='true']").length, 0);

  textFlow.destroy();
});

test("duplicate initialization fails safely with diagnostics and no extra registration", () => {
  const context = makeContext();
  const firstTextFlow = initObstacleTextFlow(context);
  const secondTextFlow = initObstacleTextFlow(context);

  assert.deepEqual(secondTextFlow.getDiagnostics().warnings.map((warning) => {
    return warning.type;
  }), ["duplicate-initialization"]);
  assert.deepEqual(secondTextFlow.refresh(), {
    containers: [],
    obstacles: [],
    changedItemIds: []
  });
  assert.equal(context.spatial.getSubscriberCount(), 1);

  firstTextFlow.destroy();
  const thirdTextFlow = initObstacleTextFlow(context);

  assert.equal(context.spatial.getSubscriberCount(), 1);

  secondTextFlow.destroy();
  thirdTextFlow.destroy();
});

function makeContext() {
  const source = makeElement({
    tagName: "p",
    attributes: {
      "data-obstacle-text-flow-source": "copy-source"
    },
    children: [
      makeTextNode("Hello")
    ]
  });
  const container = makeElement({
    attributes: {
      "data-obstacle-text-flow-root": "copy",
      "data-obstacle-text-flow-safety": "8"
    },
    rect: {
      left: 0,
      top: 0,
      width: 200,
      height: 100
    },
    children: [source]
  });
  const obstacle = makeElement({
    attributes: {
      "data-obstacle-text-flow-obstacle": "hero",
      "data-obstacle-text-flow-safety": "4"
    },
    rect: {
      left: 50,
      top: 10,
      width: 20,
      height: 20
    }
  });
  const root = makeElement({
    children: [container, obstacle]
  });

  return {
    root,
    source,
    container,
    obstacle,
    window: makeWindow(),
    document: makeDocument(),
    spatial: makeSpatial(),
    pretextAdapter: makePretextAdapter()
  };
}
