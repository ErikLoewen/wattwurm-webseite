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

test("Spatial flushes drive obstacle enter, update, and leave diagnostics", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(50, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  assert.equal(textFlow.getDiagnostics().activePairCount, 1);
  assert.equal(textFlow.getDiagnostics().routingCount, 1);
  assert.equal(textFlow.getDebugSnapshot().generatedOutputCount > 0, true);
  assert.equal(getGeneratedLines(context.root)[0].style.left, "70px");
  assert.deepEqual(
    textFlow.getDiagnostics().rectangleConversions["copy::hero"].left,
    50
  );

  const obstacle = findObstacle(context.root, "hero");
  obstacle.setBoundingClientRect(rect(70, 10, 20, 20));
  emitExternalElementUpdate(context.spatial, obstacle);
  assert.equal(context.spatial.getPendingFlushCount(), 1);
  context.spatial.flushScheduled();

  assert.equal(textFlow.getDiagnostics().activePairCount, 1);
  assert.equal(
    textFlow.getDiagnostics().rectangleConversions["copy::hero"].left,
    70
  );
  assert.equal(textFlow.getDiagnostics().routingCount, 2);
  assert.equal(getGeneratedLines(context.root)[0].style.left, "90px");

  obstacle.setBoundingClientRect(rect(250, 10, 20, 20));
  emitExternalElementUpdate(context.spatial, obstacle);
  context.spatial.flushScheduled();

  assert.equal(textFlow.getDiagnostics().activePairCount, 0);
  assert.match(textFlow.getDiagnostics().lastLayoutReason, /leave/);
  assert.equal(getGeneratedLines(context.root).length, 0);

  textFlow.destroy();
});

test("several synchronous movements still produce one scheduled Spatial flush", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(50, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);
  const obstacle = findObstacle(context.root, "hero");

  context.spatial.flushScheduled();
  obstacle.setBoundingClientRect(rect(60, 10, 20, 20));
  emitExternalElementUpdate(context.spatial, obstacle);
  obstacle.setBoundingClientRect(rect(70, 10, 20, 20));
  emitExternalElementUpdate(context.spatial, obstacle);

  assert.equal(context.spatial.getPendingFlushCount(), 1);
  context.spatial.flushScheduled();
  assert.equal(textFlow.getDiagnostics().routingCount, 2);
  assert.equal(
    textFlow.getDiagnostics().rectangleConversions["copy::hero"].left,
    70
  );

  textFlow.destroy();
});

test("one obstacle can affect several containers", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 100, 100)
        },
        {
          id: "aside",
          rect: rect(80, 0, 100, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(90, 20, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();

  assert.equal(textFlow.getDiagnostics().activePairCount, 2);
  assert.deepEqual(Object.keys(textFlow.getDiagnostics().rectangleConversions).sort(), [
    "aside::hero",
    "copy::hero"
  ]);

  textFlow.destroy();
});

test("several obstacles can affect one container", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(40, 10, 20, 20)
        },
        {
          id: "badge",
          rect: rect(120, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();

  assert.equal(textFlow.getDiagnostics().activePairCount, 2);
  assert.deepEqual(Object.keys(textFlow.getDiagnostics().rectangleConversions).sort(), [
    "copy::badge",
    "copy::hero"
  ]);

  textFlow.destroy();
});

test("scroll, viewport resize, and explicit refresh use Spatial scheduling", () => {
  const window = makeWindow();
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(40, 10, 20, 20)
        }
      ]
    }),
    window
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  window.dispatchEvent({
    type: "scroll"
  });
  assert.equal(context.spatial.scheduledUpdates.at(-1).reason, "viewport-scroll");
  context.spatial.flushScheduled();

  window.dispatchEvent({
    type: "resize"
  });
  assert.equal(context.spatial.scheduledUpdates.at(-1).reason, "viewport-resize");

  textFlow.scheduleUpdate({
    reason: "manual-refresh"
  });
  assert.equal(context.spatial.scheduledUpdates.at(-1).reason, "manual-refresh");

  textFlow.destroy();
  assert.equal(window.getListenerCountByType("scroll"), 0);
  assert.equal(window.getListenerCountByType("resize"), 0);
});

test("container movement without size change recalculates local projections", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(50, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);
  const container = findContainer(context.root, "copy");

  context.spatial.flushScheduled();
  assert.equal(
    textFlow.getDiagnostics().rectangleConversions["copy::hero"].left,
    50
  );

  container.setBoundingClientRect(rect(10, 0, 200, 100));
  textFlow.scheduleUpdate({
    reason: "container-move"
  });
  context.spatial.flushScheduled();

  assert.equal(
    textFlow.getDiagnostics().rectangleConversions["copy::hero"].left,
    40
  );

  textFlow.destroy();
});

test("unregistering active obstacles or containers clears active pairs", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(50, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);
  const obstacle = findObstacle(context.root, "hero");

  context.spatial.flushScheduled();
  assert.equal(textFlow.getDiagnostics().activePairCount, 1);

  obstacle.removeAttribute("data-obstacle-text-flow-obstacle");
  textFlow.refresh({
    reason: "obstacle-removed"
  });

  assert.equal(textFlow.getDiagnostics().activePairCount, 0);
  assert.deepEqual(context.spatial.listItemIds(), ["obstacle-text-flow-container:copy"]);

  findContainer(context.root, "copy").removeAttribute("data-obstacle-text-flow-root");
  textFlow.refresh({
    reason: "container-removed"
  });

  assert.equal(textFlow.getDiagnostics().activePairCount, 0);
  assert.deepEqual(context.spatial.listItemIds(), []);

  textFlow.destroy();
});

test("destroy while active unregisters, unsubscribes, and ignores later callbacks", () => {
  const context = makeContext({
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(50, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);

  context.spatial.flushScheduled();
  assert.equal(context.spatial.getSubscriberCount(), 1);
  assert.equal(textFlow.getDiagnostics().activePairCount, 1);

  textFlow.destroy();
  textFlow.destroy();
  context.spatial.emit({
    type: "items-updated",
    ids: ["obstacle-text-flow-obstacle:hero"],
    items: [
      {
        id: "obstacle-text-flow-obstacle:hero",
        element: findObstacle(context.root, "hero"),
        rect: rect(60, 10, 20, 20)
      }
    ],
    reasons: ["after-destroy"]
  });

  assert.equal(context.spatial.getSubscriberCount(), 0);
  assert.deepEqual(context.spatial.listItemIds(), []);
  assert.equal(textFlow.getDiagnostics().activePairCount, 0);
});

test("reinitialization does not duplicate Spatial subscriptions or rules", () => {
  const spatial = makeSpatial();
  const context = makeContext({
    root: makeTextFlowRoot(),
    spatial
  });
  const first = initObstacleTextFlow(context);

  assert.equal(spatial.getSubscriberCount(), 1);
  first.destroy();
  assert.equal(spatial.getSubscriberCount(), 0);

  const second = initObstacleTextFlow(context);

  assert.equal(spatial.getSubscriberCount(), 1);
  assert.equal(spatial.registerRuleCalls.length, 0);

  second.destroy();
});

test("position-only Spatial updates do not prepare text again", () => {
  const pretextAdapter = makePretextAdapter();
  const context = makeContext({
    pretextAdapter,
    root: makeTextFlowRoot({
      containers: [
        {
          id: "copy",
          rect: rect(0, 0, 200, 100)
        }
      ],
      obstacles: [
        {
          id: "hero",
          rect: rect(50, 10, 20, 20)
        }
      ]
    })
  });
  const textFlow = initObstacleTextFlow(context);
  const obstacle = findObstacle(context.root, "hero");

  context.spatial.flushScheduled();
  obstacle.setBoundingClientRect(rect(70, 10, 20, 20));
  emitExternalElementUpdate(context.spatial, obstacle);
  context.spatial.flushScheduled();

  assert.equal(pretextAdapter.getPreparationCount(), 1);
  assert.equal(textFlow.getDiagnostics().preparationCount, 1);

  textFlow.destroy();
});

test("generated output is excluded from text-flow Spatial participation", () => {
  const generatedObstacle = makeElement({
    attributes: {
      "data-obstacle-text-flow-generated": "line",
      "data-obstacle-text-flow-obstacle": "generated"
    },
    rect: rect(20, 20, 10, 10)
  });
  const root = makeTextFlowRoot({
    containers: [
      {
        id: "copy",
        rect: rect(0, 0, 200, 100)
      }
    ],
    obstacles: []
  });

  root.append(generatedObstacle);

  const context = makeContext({
    root
  });
  const textFlow = initObstacleTextFlow(context);

  assert.deepEqual(context.spatial.listItemIds(), ["obstacle-text-flow-container:copy"]);

  textFlow.destroy();
});

function makeContext({
  root = makeTextFlowRoot(),
  window = makeWindow(),
  document = makeDocument(),
  spatial = makeSpatial(),
  pretextAdapter = makePretextAdapter()
} = {}) {
  return {
    root,
    window,
    document,
    spatial,
    pretextAdapter
  };
}

function makeTextFlowRoot({
  containers = [
    {
      id: "copy",
      rect: rect(0, 0, 200, 100)
    }
  ],
  obstacles = []
} = {}) {
  return makeElement({
    children: [
      ...containers.map(createContainerElement),
      ...obstacles.map(createObstacleElement)
    ]
  });
}

function createContainerElement({
  id,
  rect: containerRect
}) {
  return makeElement({
    attributes: {
      "data-obstacle-text-flow-root": id
    },
    rect: containerRect,
    children: [
      makeElement({
        tagName: "p",
        attributes: {
          "data-obstacle-text-flow-source": `${id}-source`
        },
        children: [
          makeTextNode("Hello")
        ]
      })
    ]
  });
}

function createObstacleElement({
  id,
  rect: obstacleRect
}) {
  return makeElement({
    attributes: {
      "data-obstacle-text-flow-obstacle": id
    },
    rect: obstacleRect
  });
}

function findContainer(root, id) {
  return root.querySelectorAll("[data-obstacle-text-flow-root]").find((element) => {
    return element.getAttribute("data-obstacle-text-flow-root") === id;
  });
}

function findObstacle(root, id) {
  return root.querySelectorAll("[data-obstacle-text-flow-obstacle]").find((element) => {
    return element.getAttribute("data-obstacle-text-flow-obstacle") === id;
  });
}

function getGeneratedLines(root) {
  return root.querySelectorAll("[data-obstacle-text-flow-generated='line']");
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

function rect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height
  };
}
