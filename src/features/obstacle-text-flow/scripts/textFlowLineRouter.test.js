import assert from "node:assert/strict";
import test from "node:test";

import {
  createObstacleAwareTextLayout
} from "./textFlowLineRouter.js";

test("routes lines into the widest free slot beside an obstacle", () => {
  const layout = createObstacleAwareTextLayout({
    pretextAdapter: makePretextAdapter(),
    preparedEntry: {
      prepared: {
        text: "Hello"
      }
    },
    typographySnapshot: makeTypographySnapshot(),
    containerRect: rect(0, 0, 200, 100),
    activePairs: [{
      localRect: rect(0, 0, 80, 20)
    }]
  });

  assert.equal(layout.lines.length, 1);
  assert.equal(layout.lines[0].text, "Hello");
  assert.equal(layout.lines[0].x, 80);
  assert.equal(layout.lines[0].availableWidth, 120);
});

test("updates line offsets when the obstacle moves", () => {
  const baseOptions = {
    pretextAdapter: makePretextAdapter(),
    preparedEntry: {
      prepared: {
        text: "Hello"
      }
    },
    typographySnapshot: makeTypographySnapshot(),
    containerRect: rect(0, 0, 200, 100)
  };
  const first = createObstacleAwareTextLayout({
    ...baseOptions,
    activePairs: [{
      localRect: rect(0, 0, 80, 20)
    }]
  });
  const second = createObstacleAwareTextLayout({
    ...baseOptions,
    activePairs: [{
      localRect: rect(40, 0, 80, 20)
    }]
  });

  assert.equal(first.lines[0].x, 80);
  assert.equal(second.lines[0].x, 120);
});

test("skips fully blocked bands and terminates safely", () => {
  const layout = createObstacleAwareTextLayout({
    pretextAdapter: makePretextAdapter(),
    preparedEntry: {
      prepared: {
        text: "Hello"
      }
    },
    typographySnapshot: makeTypographySnapshot(),
    containerRect: rect(0, 0, 200, 100),
    activePairs: [{
      localRect: rect(0, 0, 200, 20)
    }]
  });

  assert.equal(layout.lines[0].y, 20);
  assert.equal(layout.complete, true);
});

function makePretextAdapter() {
  return {
    layoutNextLineRange(prepared, cursor, maxWidth) {
      if (cursor.graphemeIndex >= prepared.text.length) {
        return null;
      }

      return {
        width: Math.min(maxWidth, prepared.text.length * 10),
        start: {
          ...cursor
        },
        end: {
          segmentIndex: 0,
          graphemeIndex: prepared.text.length
        }
      };
    },

    materializeLineRange(prepared, range) {
      return {
        text: prepared.text.slice(range.start.graphemeIndex, range.end.graphemeIndex),
        width: range.width
      };
    }
  };
}

function makeTypographySnapshot() {
  return {
    fontSize: "16px",
    lineHeight: "20px"
  };
}

function rect(left, top, width, height) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height
  };
}
