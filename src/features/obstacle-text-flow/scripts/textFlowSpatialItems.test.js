import assert from "node:assert/strict";
import test from "node:test";

import {
  TEXT_FLOW_CONTAINER_ROLE,
  TEXT_FLOW_OBSTACLE_ROLE,
  TEXT_FLOW_OWNER
} from "./textFlowConstants.js";
import {
  initTextFlowSpatialItems
} from "./textFlowSpatialItems.js";
import {
  makeElement,
  makeSpatial
} from "./fixtures/textFlowTestDom.js";

test("registers only approved text-flow Spatial roles and IDs", () => {
  const spatial = makeSpatial();
  const containerElement = makeElement({
    rect: {
      left: 0,
      top: 0,
      width: 200,
      height: 100
    }
  });
  const obstacleElement = makeElement({
    rect: {
      left: 20,
      top: 10,
      width: 30,
      height: 30
    }
  });
  const items = initTextFlowSpatialItems({
    spatial
  });

  const result = items.sync({
    containers: [
      {
        id: "copy",
        element: containerElement
      }
    ],
    obstacles: [
      {
        id: "hero",
        element: obstacleElement
      }
    ]
  });

  assert.deepEqual(result.changedItemIds, [
    "obstacle-text-flow-container:copy",
    "obstacle-text-flow-obstacle:hero"
  ]);
  assert.deepEqual(spatial.registeredItems.map((item) => {
    return {
      id: item.id,
      roles: item.roles,
      meta: item.meta
    };
  }), [
    {
      id: "obstacle-text-flow-container:copy",
      roles: [TEXT_FLOW_CONTAINER_ROLE],
      meta: {
        owner: TEXT_FLOW_OWNER,
        containerId: "copy"
      }
    },
    {
      id: "obstacle-text-flow-obstacle:hero",
      roles: [TEXT_FLOW_OBSTACLE_ROLE],
      meta: {
        owner: TEXT_FLOW_OWNER,
        obstacleId: "hero"
      }
    }
  ]);
  assert.equal(spatial.registerRuleCalls.length, 0);

  items.destroy();
});

test("maps external Spatial updates for the same element to owned item IDs", () => {
  const spatial = makeSpatial();
  const obstacleElement = makeElement();
  const items = initTextFlowSpatialItems({
    spatial
  });

  items.sync({
    obstacles: [
      {
        id: "hero",
        element: obstacleElement
      }
    ]
  });

  assert.deepEqual(items.getOwnedItemIdsForEvent({
    type: "items-updated",
    ids: ["editable:1"],
    items: [
      {
        id: "editable:1",
        element: obstacleElement
      }
    ]
  }), ["obstacle-text-flow-obstacle:hero"]);

  items.destroy();
});

test("unregisters stale owned items during sync and destroy", () => {
  const spatial = makeSpatial();
  const containerElement = makeElement();
  const items = initTextFlowSpatialItems({
    spatial
  });

  items.sync({
    containers: [
      {
        id: "copy",
        element: containerElement
      }
    ]
  });
  const result = items.sync({
    containers: []
  });

  assert.deepEqual(result.changedItemIds, ["obstacle-text-flow-container:copy"]);
  assert.deepEqual(spatial.listItemIds(), []);

  items.destroy();
  assert.deepEqual(spatial.listItemIds(), []);
});
