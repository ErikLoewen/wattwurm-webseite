import assert from "node:assert/strict";
import test from "node:test";

import {
  initObstacleTextFlow
} from "./index.js";
import {
  createPretextAdapter
} from "./scripts/pretextAdapter.js";
import {
  makeDocument,
  makeElement,
  makePretextAdapter,
  makeSpatial,
  makeTextNode,
  makeWindow
} from "./scripts/fixtures/textFlowTestDom.js";

test("init always returns the approved public API", () => {
  const textFlow = initObstacleTextFlow();

  assertPublicApi(textFlow);
  assert.deepEqual(textFlow.refresh(), {
    containers: [],
    obstacles: [],
    changedItemIds: []
  });
  assert.equal(textFlow.scheduleUpdate(), null);
  assert.deepEqual(textFlow.renderDebug(), {
    changed: false
  });
});

test("safe API destroy is idempotent and disables scheduling", () => {
  const textFlow = initObstacleTextFlow();

  textFlow.destroy();
  textFlow.destroy();

  assert.equal(textFlow.scheduleUpdate(), null);
  assert.deepEqual(textFlow.refresh(), {
    containers: [],
    obstacles: [],
    changedItemIds: []
  });
  assert.deepEqual(textFlow.getDiagnostics().warnings, []);
});

test("active source layer discovers and prepares valid containers", () => {
  const context = makeContext({
    root: makeTextFlowRoot()
  });
  const textFlow = initObstacleTextFlow(context);

  assertPublicApi(textFlow);
  assert.deepEqual(textFlow.refresh(), {
    containers: ["copy"],
    obstacles: [],
    changedItemIds: ["obstacle-text-flow-container:copy"]
  });
  assert.deepEqual(textFlow.getDiagnostics().discoveredContainerIds, ["copy"]);
  assert.equal(context.pretextAdapter.getPreparationCount(), 1);
  assert.equal(context.root.querySelectorAll("[data-obstacle-text-flow-generated]").length, 0);
  assert.deepEqual(context.spatial.listItemIds(), ["obstacle-text-flow-container:copy"]);

  textFlow.destroy();
});

test("destroy followed by reinitialization creates exactly one observer", () => {
  const MutationObserver = makeMutationObserverClass();
  const context = makeContext({
    root: makeTextFlowRoot(),
    window: makeWindow({
      MutationObserver
    })
  });
  const firstTextFlow = initObstacleTextFlow(context);

  assert.equal(MutationObserver.getConnectedCount(), 1);
  firstTextFlow.destroy();
  assert.equal(MutationObserver.getConnectedCount(), 0);

  const secondTextFlow = initObstacleTextFlow(context);

  assert.equal(MutationObserver.getConnectedCount(), 1);
  assert.equal(context.root.querySelectorAll("[data-obstacle-text-flow-generated]").length, 0);

  secondTextFlow.destroy();
});

test("source mutation invalidates preparation", () => {
  const MutationObserver = makeMutationObserverClass();
  const textNode = makeTextNode("First");
  const context = makeContext({
    root: makeTextFlowRoot({
      textNode
    }),
    window: makeWindow({
      MutationObserver
    })
  });
  const textFlow = initObstacleTextFlow(context);

  assert.equal(context.pretextAdapter.getPreparationCount(), 1);

  textNode.nodeValue = "Second";
  MutationObserver.triggerAll([
    {
      target: textNode,
      type: "characterData",
      addedNodes: [],
      removedNodes: []
    }
  ]);

  assert.equal(context.window.getPendingFrameCount(), 1);
  context.window.flushAnimationFrames();
  assert.equal(context.pretextAdapter.getPreparationCount(), 2);
  assert.equal(
    textFlow.getDiagnostics().preparationInvalidationReason,
    "source-text-mutation"
  );

  textFlow.destroy();
});

test("generated output mutation does not become canonical input", () => {
  const MutationObserver = makeMutationObserverClass();
  const generatedLine = makeElement({
    attributes: {
      "data-obstacle-text-flow-generated": "line"
    },
    children: [
      makeTextNode("Generated")
    ]
  });
  const root = makeTextFlowRoot();
  const context = makeContext({
    root,
    window: makeWindow({
      MutationObserver
    })
  });
  const textFlow = initObstacleTextFlow(context);

  assert.equal(context.pretextAdapter.getPreparationCount(), 1);

  root.append(generatedLine);
  MutationObserver.triggerAll([
    {
      target: root,
      type: "childList",
      addedNodes: [generatedLine],
      removedNodes: []
    }
  ]);

  assert.equal(context.window.getPendingFrameCount(), 0);
  assert.equal(context.pretextAdapter.getPreparationCount(), 1);
  assert.equal(context.pretextAdapter.getCalls()[0].text, "Hello");

  textFlow.destroy();
});

test("destroyed active layer does not respond to scheduling", () => {
  const textFlow = initObstacleTextFlow(makeContext({
    root: makeTextFlowRoot()
  }));

  textFlow.destroy();

  assert.equal(textFlow.scheduleUpdate(), null);
  assert.equal(textFlow.getDebugSnapshot().destroyed, true);
  assert.equal(textFlow.getDebugSnapshot().scheduled, false);
});

test("pretext adapter exposes only installed architecture APIs", () => {
  const adapter = createPretextAdapter();

  assert.deepEqual(adapter.getCapabilities(), {
    prepareWithSegments: true,
    layoutNextLineRange: true,
    materializeLineRange: true
  });
});

function assertPublicApi(api) {
  assert.equal(typeof api, "object");
  assert.equal(typeof api.refresh, "function");
  assert.equal(typeof api.scheduleUpdate, "function");
  assert.equal(typeof api.getDiagnostics, "function");
  assert.equal(typeof api.getDebugSnapshot, "function");
  assert.equal(typeof api.renderDebug, "function");
  assert.equal(typeof api.destroy, "function");
}

function makeContext({
  root = makeElement(),
  window = makeWindow(),
  document = makeDocument(),
  pretextAdapter = makePretextAdapter(),
  spatial = makeSpatial()
} = {}) {
  return {
    root,
    window,
    document,
    pretextAdapter,
    spatial
  };
}

function makeTextFlowRoot({
  textNode = makeTextNode("Hello")
} = {}) {
  const source = makeElement({
    tagName: "p",
    attributes: {
      "data-obstacle-text-flow-source": "copy-source"
    },
    children: [textNode]
  });

  return makeElement({
    attributes: {
      "data-obstacle-text-flow-root": "copy"
    },
    children: [source]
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
