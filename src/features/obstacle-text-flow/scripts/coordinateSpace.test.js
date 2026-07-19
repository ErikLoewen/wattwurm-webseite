import assert from "node:assert/strict";
import test from "node:test";

import {
  convertViewportRectToContainerLocal,
  expandRect,
  rectsOverlap
} from "./coordinateSpace.js";

test("converts viewport rectangles to container-local coordinates", () => {
  assert.deepEqual(convertViewportRectToContainerLocal({
    containerRect: {
      left: 100,
      top: 50,
      width: 300,
      height: 200
    },
    rect: {
      left: 140,
      top: 90,
      width: 20,
      height: 10
    }
  }), {
    x: 40,
    y: 40,
    left: 40,
    top: 40,
    width: 20,
    height: 10,
    right: 60,
    bottom: 50
  });
});

test("safety-distance expansion uses Spatial rectangle semantics", () => {
  assert.deepEqual(expandRect({
    left: 10,
    top: 20,
    width: 30,
    height: 40
  }, 4), {
    x: 6,
    y: 16,
    left: 6,
    top: 16,
    width: 38,
    height: 48,
    right: 44,
    bottom: 64
  });
});

test("touching obstacle edges are not treated as overlap", () => {
  assert.equal(rectsOverlap({
    left: 0,
    top: 0,
    width: 100,
    height: 100
  }, {
    left: 100,
    top: 0,
    width: 40,
    height: 100
  }), false);
});
