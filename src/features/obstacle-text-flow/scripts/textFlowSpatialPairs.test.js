import assert from "node:assert/strict";
import test from "node:test";

import {
  initTextFlowSpatialPairs
} from "./textFlowSpatialPairs.js";

test("tracks obstacle enter, update, and leave transitions", () => {
  const pairs = initTextFlowSpatialPairs();
  const container = createContainer("copy");
  const obstacle = createObstacle("hero");
  let obstacleRect = {
    left: 20,
    top: 20,
    width: 30,
    height: 30
  };

  const first = pairs.update(createPairInput({
    containers: [container],
    obstacles: [obstacle],
    obstacleRect
  }));

  assert.equal(first.activePairCount, 1);
  assert.deepEqual(first.changes.map((change) => {
    return change.type;
  }), ["enter"]);
  assert.deepEqual(first.rectangleConversions["copy::hero"], {
    x: 20,
    y: 20,
    left: 20,
    top: 20,
    width: 30,
    height: 30,
    right: 50,
    bottom: 50
  });

  obstacleRect = {
    left: 30,
    top: 20,
    width: 30,
    height: 30
  };

  const second = pairs.update(createPairInput({
    containers: [container],
    obstacles: [obstacle],
    obstacleRect
  }));

  assert.equal(second.activePairCount, 1);
  assert.deepEqual(second.changes.map((change) => {
    return change.type;
  }), ["update"]);

  obstacleRect = {
    left: 140,
    top: 20,
    width: 30,
    height: 30
  };

  const third = pairs.update(createPairInput({
    containers: [container],
    obstacles: [obstacle],
    obstacleRect
  }));

  assert.equal(third.activePairCount, 0);
  assert.deepEqual(third.changes.map((change) => {
    return change.type;
  }), ["leave"]);
});

test("uses safety distance when projecting active pairs", () => {
  const pairs = initTextFlowSpatialPairs();
  const result = pairs.update(createPairInput({
    containers: [
      createContainer("copy", {
        safetyDistance: 5
      })
    ],
    obstacles: [createObstacle("hero")],
    obstacleRect: {
      left: 100,
      top: 20,
      width: 10,
      height: 10
    }
  }));

  assert.equal(result.activePairCount, 1);
  assert.equal(result.rectangleConversions["copy::hero"].left, 95);
});

test("keeps overlapping obstacles as independent active pairs", () => {
  const pairs = initTextFlowSpatialPairs();
  const result = pairs.update(createPairInput({
    containers: [
      createContainer("copy")
    ],
    obstacles: [
      createObstacle("hero"),
      createObstacle("badge")
    ],
    obstacleRectsById: {
      hero: {
        left: 20,
        top: 20,
        width: 40,
        height: 30
      },
      badge: {
        left: 35,
        top: 25,
        width: 40,
        height: 30
      }
    }
  }));

  assert.equal(result.activePairCount, 2);
  assert.deepEqual(Object.keys(result.rectangleConversions).sort(), [
    "copy::badge",
    "copy::hero"
  ]);
  assert.deepEqual(result.changes.map((change) => {
    return change.key;
  }).sort(), [
    "copy::badge",
    "copy::hero"
  ]);
});

test("ignores pairs whose explicit groups do not match", () => {
  const pairs = initTextFlowSpatialPairs();
  const result = pairs.update(createPairInput({
    containers: [
      createContainer("copy", {
        groupId: "article"
      })
    ],
    obstacles: [
      createObstacle("hero", {
        groupId: "aside"
      })
    ],
    obstacleRect: {
      left: 20,
      top: 20,
      width: 30,
      height: 30
    }
  }));

  assert.equal(result.activePairCount, 0);
  assert.deepEqual(result.changes, []);
});

function createPairInput({
  containers,
  obstacles,
  containerRect = {
    left: 0,
    top: 0,
    width: 100,
    height: 100
  },
  obstacleRect,
  obstacleRectsById = {}
}) {
  return {
    containers,
    obstacles,
    getContainerSnapshot() {
      return {
        rect: containerRect
      };
    },
    getObstacleSnapshot(obstacleId) {
      return {
        rect: obstacleRectsById[obstacleId] || obstacleRect
      };
    }
  };
}

function createContainer(id, options = {}) {
  return {
    id,
    groupId: "",
    safetyDistance: 0,
    ...options
  };
}

function createObstacle(id, options = {}) {
  return {
    id,
    groupId: "",
    safetyDistance: 0,
    ...options
  };
}
