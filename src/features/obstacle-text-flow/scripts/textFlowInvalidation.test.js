import assert from "node:assert/strict";
import test from "node:test";

import {
  initObstacleTextFlow
} from "../index.js";
import {
  makeControllableFonts,
  makeDocument,
  makeElement,
  makePretextAdapter,
  makeResizeObserverClass,
  makeSpatial,
  makeTextNode,
  makeWindow
} from "./fixtures/textFlowTestDom.js";

test("source text and supported inline markup mutations batch into one preparation", () => {
  const MutationObserver = makeMutationObserverClass();
  const context = makeContext({
    MutationObserver
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  const before = getCounts(textFlow, context);
  context.textNode.nodeValue = "Hello again";
  MutationObserver.triggerAll([
    {
      type: "characterData",
      target: context.textNode,
      addedNodes: [],
      removedNodes: []
    }
  ]);
  const br = makeElement({
    tagName: "br"
  });
  context.source.append(br);
  MutationObserver.triggerAll([
    {
      type: "childList",
      target: context.source,
      addedNodes: [br],
      removedNodes: []
    }
  ]);

  assert.equal(context.window.getPendingFrameCount(), 1);
  assert.equal(context.pretextAdapter.getPreparationCount(), before.preparation);
  context.window.flushAnimationFrames();

  assert.equal(context.pretextAdapter.getPreparationCount(), before.preparation + 1);
  assert.equal(textFlow.getDiagnostics().routingCount, before.routing + 1);
  assert.equal(textFlow.getDiagnostics().renderCount, before.render + 1);

  textFlow.destroy();
});

test("generated mutations are filtered and do not recursively prepare", () => {
  const MutationObserver = makeMutationObserverClass();
  const context = makeContext({
    MutationObserver
  });
  const textFlow = initObstacleTextFlow(context);
  const generatedLine = makeElement({
    attributes: {
      "data-obstacle-text-flow-generated": "line"
    },
    children: [
      makeTextNode("Generated")
    ]
  });

  context.spatial.flushScheduled();
  MutationObserver.triggerAll([
    {
      type: "childList",
      target: context.container,
      addedNodes: [generatedLine],
      removedNodes: []
    }
  ]);

  assert.equal(context.window.getPendingFrameCount(), 0);
  assert.equal(context.pretextAdapter.getPreparationCount(), 1);

  textFlow.destroy();
});

test("preparation-relevant typography changes reprepare and rerender while active", () => {
  const cases = [
    ["fontFamily", "Georgia, serif"],
    ["fontSize", "20px"],
    ["fontWeight", "700"],
    ["fontStyle", "italic"],
    ["letterSpacing", "1px"],
    ["whiteSpace", "pre-wrap"],
    ["wordBreak", "keep-all"]
  ];

  cases.forEach(([propertyName, value]) => {
    const MutationObserver = makeMutationObserverClass();
    const context = makeContext({
      MutationObserver
    });
    const textFlow = initObstacleTextFlow(context);

    context.spatial.flushScheduled();
    const before = getCounts(textFlow, context);
    context.source.computedStyle[propertyName] = value;
    triggerAttributeMutation({
      MutationObserver,
      target: context.source,
      attributeName: "style"
    });
    context.window.flushAnimationFrames();

    assert.equal(
      context.pretextAdapter.getPreparationCount(),
      before.preparation + 1,
      `${propertyName} should reprepare`
    );
    assert.equal(textFlow.getDiagnostics().routingCount, before.routing + 1);
    assert.equal(textFlow.getDiagnostics().renderCount, before.render + 1);

    textFlow.destroy();
  });
});

test("layout-only typography changes do not reprepare", () => {
  const cases = [
    ["lineHeight", "32px", "style"],
    ["direction", "rtl", "dir"]
  ];

  cases.forEach(([propertyName, value, attributeName]) => {
    const MutationObserver = makeMutationObserverClass();
    const context = makeContext({
      MutationObserver
    });
    const textFlow = initObstacleTextFlow(context);

    context.spatial.flushScheduled();
    const before = getCounts(textFlow, context);
    context.source.computedStyle[propertyName] = value;
    triggerAttributeMutation({
      MutationObserver,
      target: context.source,
      attributeName
    });
    context.window.flushAnimationFrames();

    assert.equal(
      context.pretextAdapter.getPreparationCount(),
      before.preparation,
      `${propertyName} should not reprepare`
    );
    assert.equal(textFlow.getDiagnostics().routingCount, before.routing + 1);
    assert.equal(textFlow.getDiagnostics().renderCount, before.render + 1);

    textFlow.destroy();
  });
});

test("position-only updates reroute without rediscovery, typography reads, or preparation", () => {
  const MutationObserver = makeMutationObserverClass();
  const context = makeContext({
    MutationObserver
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  const before = getCounts(textFlow, context);
  context.obstacle.setBoundingClientRect(rect(70, 10, 20, 20));
  emitExternalElementUpdate(context.spatial, context.obstacle);
  context.spatial.flushScheduled();

  assert.equal(context.pretextAdapter.getPreparationCount(), before.preparation);
  assert.equal(textFlow.getDiagnostics().discoveredContainerIds.length, 1);
  assert.equal(MutationObserver.getConnectedCount(), 1);
  assert.equal(textFlow.getDiagnostics().routingCount, before.routing + 1);

  const afterObstacleMove = getCounts(textFlow, context);
  context.container.setBoundingClientRect(rect(10, 0, 200, 100));
  emitExternalElementUpdate(context.spatial, context.container);
  context.spatial.flushScheduled();

  assert.equal(context.pretextAdapter.getPreparationCount(), before.preparation);
  assert.equal(MutationObserver.getConnectedCount(), 1);
  assert.equal(textFlow.getDiagnostics().routingCount, afterObstacleMove.routing + 1);

  textFlow.destroy();
});

test("container and obstacle resize use ResizeObserver and do not reprepare", () => {
  const ResizeObserver = makeResizeObserverClass();
  const context = makeContext({
    ResizeObserver
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  assert.equal(ResizeObserver.getObservedCount(), 2);

  const beforeContainerResize = getCounts(textFlow, context);
  context.container.setBoundingClientRect(rect(0, 0, 240, 100));
  ResizeObserver.trigger([context.container]);
  assert.equal(context.spatial.scheduledUpdates.at(-1).reason, "resize-observer");
  context.spatial.flushScheduled();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeContainerResize.preparation);
  assert.equal(textFlow.getDiagnostics().routingCount, beforeContainerResize.routing + 1);

  const beforeObstacleResize = getCounts(textFlow, context);
  context.obstacle.setBoundingClientRect(rect(50, 10, 40, 20));
  ResizeObserver.trigger([context.obstacle]);
  context.spatial.flushScheduled();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeObstacleResize.preparation);
  assert.equal(textFlow.getDiagnostics().routingCount, beforeObstacleResize.routing + 1);

  textFlow.destroy();
  assert.equal(ResizeObserver.getObservedCount(), 0);
});

test("safety-distance and obstacle enablement change layout without preparation", () => {
  const MutationObserver = makeMutationObserverClass();
  const context = makeContext({
    MutationObserver
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  const beforeSafety = getCounts(textFlow, context);
  context.obstacle.setAttribute("data-obstacle-text-flow-safety", "12");
  triggerAttributeMutation({
    MutationObserver,
    target: context.obstacle,
    attributeName: "data-obstacle-text-flow-safety"
  });
  context.window.flushAnimationFrames();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeSafety.preparation);
  assert.equal(textFlow.getDiagnostics().routingCount, beforeSafety.routing + 1);

  const beforeDisable = getCounts(textFlow, context);
  context.obstacle.setAttribute("data-obstacle-text-flow-disabled", "true");
  triggerAttributeMutation({
    MutationObserver,
    target: context.obstacle,
    attributeName: "data-obstacle-text-flow-disabled"
  });
  context.window.flushAnimationFrames();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeDisable.preparation);
  assert.equal(textFlow.getDiagnostics().activePairCount, 0);
  assert.equal(textFlow.getDiagnostics().renderCount, beforeDisable.render + 1);

  const beforeEnable = getCounts(textFlow, context);
  context.obstacle.removeAttribute("data-obstacle-text-flow-disabled");
  triggerAttributeMutation({
    MutationObserver,
    target: context.obstacle,
    attributeName: "data-obstacle-text-flow-disabled"
  });
  context.window.flushAnimationFrames();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeEnable.preparation);
  assert.equal(textFlow.getDiagnostics().activeObstacleIds.includes("hero"), true);

  textFlow.destroy();
});

test("source, obstacle, container, and root removal clean up layout state", () => {
  const MutationObserver = makeMutationObserverClass();
  const context = makeContext({
    MutationObserver
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  const beforeObstacleRemoval = getCounts(textFlow, context);
  context.obstacle.remove();
  MutationObserver.triggerAll([
    {
      type: "childList",
      target: context.root,
      addedNodes: [],
      removedNodes: [context.obstacle]
    }
  ]);
  context.window.flushAnimationFrames();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeObstacleRemoval.preparation);
  assert.equal(textFlow.getDiagnostics().activePairCount, 0);
  assert.equal(textFlow.getDiagnostics().renderCount, beforeObstacleRemoval.render + 1);

  context.source.remove();
  MutationObserver.triggerAll([
    {
      type: "childList",
      target: context.container,
      addedNodes: [],
      removedNodes: [context.source]
    }
  ]);
  context.window.flushAnimationFrames();
  assert.deepEqual(textFlow.getDiagnostics().activeContainerIds, []);

  context.container.remove();
  MutationObserver.triggerAll([
    {
      type: "childList",
      target: context.root,
      addedNodes: [],
      removedNodes: [context.container]
    }
  ]);
  context.window.flushAnimationFrames();
  assert.deepEqual(context.spatial.listItemIds(), []);

  const parent = makeElement({
    children: [context.root]
  });
  context.root.remove();
  MutationObserver.triggerAll([
    {
      type: "childList",
      target: parent,
      addedNodes: [],
      removedNodes: [context.root]
    }
  ]);
  context.window.flushAnimationFrames();
  assert.deepEqual(textFlow.getDiagnostics().activeContainerIds, []);

  textFlow.destroy();
});

test("manual refresh without input changes is inert", () => {
  const context = makeContext();
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  const before = getCounts(textFlow, context);
  textFlow.refresh({
    reason: "manual-refresh"
  });

  assert.equal(context.pretextAdapter.getPreparationCount(), before.preparation);
  assert.equal(textFlow.getDiagnostics().routingCount, before.routing);
  assert.equal(textFlow.getDiagnostics().renderCount, before.render);

  textFlow.destroy();
});

test("font readiness forces preparation and late font callbacks are harmless", async () => {
  const MutationObserver = makeMutationObserverClass();
  const fonts = makeControllableFonts();
  const document = makeDocument({
    fonts
  });
  const context = makeContext({
    MutationObserver,
    document
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  const beforeReady = getCounts(textFlow, context);
  fonts.resolveReady();
  await Promise.resolve();
  assert.equal(context.window.getPendingFrameCount(), 1);
  context.window.flushAnimationFrames();

  assert.equal(context.pretextAdapter.getPreparationCount(), beforeReady.preparation + 1);

  fonts.resetReady();
  const beforeFontChange = getCounts(textFlow, context);
  context.source.computedStyle.fontFamily = "Georgia, serif";
  triggerAttributeMutation({
    MutationObserver,
    target: context.source,
    attributeName: "style"
  });
  context.window.flushAnimationFrames();
  assert.equal(context.pretextAdapter.getPreparationCount(), beforeFontChange.preparation + 1);

  fonts.resolveReady();
  await Promise.resolve();
  context.window.flushAnimationFrames();
  assert.equal(context.pretextAdapter.getPreparationCount(), beforeFontChange.preparation + 2);

  fonts.resetReady();
  textFlow.destroy();
  fonts.resolveReady();
  await Promise.resolve();
  assert.equal(context.window.getPendingFrameCount(), 0);
});

test("destroy cancels pending work and reinitialization creates one observer set", () => {
  const MutationObserver = makeMutationObserverClass();
  const ResizeObserver = makeResizeObserverClass();
  const context = makeContext({
    MutationObserver,
    ResizeObserver
  });
  const firstTextFlow = initObstacleTextFlow(context);

  MutationObserver.triggerAll([
    {
      type: "characterData",
      target: context.textNode,
      addedNodes: [],
      removedNodes: []
    }
  ]);
  assert.equal(context.window.getPendingFrameCount(), 1);
  firstTextFlow.destroy();
  firstTextFlow.destroy();

  assert.equal(context.window.getPendingFrameCount(), 0);
  assert.equal(MutationObserver.getConnectedCount(), 0);
  assert.equal(ResizeObserver.getObservedCount(), 0);

  MutationObserver.triggerAll([
    {
      type: "characterData",
      target: context.textNode,
      addedNodes: [],
      removedNodes: []
    }
  ]);
  context.window.flushAnimationFrames();
  assert.equal(context.pretextAdapter.getPreparationCount(), 1);

  const secondTextFlow = initObstacleTextFlow(context);

  assert.equal(MutationObserver.getConnectedCount(), 1);
  assert.equal(ResizeObserver.getConnectedCount(), 1);
  assert.equal(ResizeObserver.getObservedCount(), 2);
  assert.equal(context.spatial.getSubscriberCount(), 1);

  secondTextFlow.destroy();
});

test("locked editable obstacles participate without changing editor interaction", () => {
  const context = makeContext({
    obstacleAttributes: {
      "data-editable-kind": "text",
      "data-editable-interaction": "locked"
    }
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();

  assert.equal(textFlow.getDiagnostics().activePairCount, 1);
  assert.equal(context.obstacle.getAttribute("data-editable-interaction"), "locked");
  assert.equal(context.obstacle.dataset.editableInteraction, "locked");

  textFlow.destroy();
});

function makeContext({
  MutationObserver = null,
  ResizeObserver = null,
  document = makeDocument(),
  obstacleAttributes = {}
} = {}) {
  const textNode = makeTextNode("Hello");
  const source = makeElement({
    tagName: "p",
    attributes: {
      "data-obstacle-text-flow-source": "copy-source"
    },
    children: [textNode]
  });
  const container = makeElement({
    attributes: {
      "data-obstacle-text-flow-root": "copy"
    },
    rect: rect(0, 0, 200, 100),
    children: [source]
  });
  const obstacle = makeElement({
    attributes: {
      "data-obstacle-text-flow-obstacle": "hero",
      ...obstacleAttributes
    },
    rect: rect(50, 10, 20, 20)
  });
  const root = makeElement({
    children: [
      container,
      obstacle
    ]
  });
  const window = makeWindow({
    MutationObserver,
    ResizeObserver
  });
  const pretextAdapter = makePretextAdapter();

  return {
    root,
    container,
    source,
    textNode,
    obstacle,
    window,
    document,
    spatial: makeSpatial(),
    pretextAdapter
  };
}

function getCounts(textFlow, context) {
  const diagnostics = textFlow.getDiagnostics();

  return {
    preparation: context.pretextAdapter.getPreparationCount(),
    routing: diagnostics.routingCount,
    render: diagnostics.renderCount
  };
}

function triggerAttributeMutation({
  MutationObserver,
  target,
  attributeName
}) {
  MutationObserver.triggerAll([
    {
      type: "attributes",
      target,
      attributeName,
      addedNodes: [],
      removedNodes: []
    }
  ]);
}

function emitExternalElementUpdate(spatial, element) {
  spatial.emit({
    type: "items-updated",
    ids: ["editable:1"],
    items: [
      {
        id: "editable:1",
        element,
        rect: element.getBoundingClientRect()
      }
    ],
    reasons: ["editable-element-update"]
  });
}

function makeMutationObserverClass() {
  const observers = [];

  class TestMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.connected = false;
      observers.push(this);
    }

    observe() {
      this.connected = true;
    }

    disconnect() {
      this.connected = false;
    }
  }

  TestMutationObserver.getConnectedCount = function getConnectedCount() {
    return observers.filter((observer) => {
      return observer.connected;
    }).length;
  };

  TestMutationObserver.triggerAll = function triggerAll(records) {
    observers.forEach((observer) => {
      if (observer.connected) {
        observer.callback(records);
      }
    });
  };

  return TestMutationObserver;
}

function rect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height
  };
}
