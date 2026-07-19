import assert from "node:assert/strict";
import test from "node:test";

import {
  initSpatial
} from "../../../core/spatial/index.js";
import {
  initOverlapHooks
} from "../index.js";

test("locked overlap source still fires enter update and leave", () => {
  const calls = [];
  const spatial = initSpatial();
  const source = makeElement({
    attributes: {
      "data-editable-interaction": "locked",
      "data-overlap-source": "hero-text"
    },
    left: 0,
    top: 0,
    width: 20,
    height: 20
  });
  const target = makeElement({
    attributes: {
      "data-overlap-target": "hero-hitbox"
    },
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([
      source,
      target
    ])
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {
      calls.push("enter");
    },
    onUpdate() {
      calls.push("update");
    },
    onLeave() {
      calls.push("leave");
    }
  });

  spatial.flush();

  source.left = 2;
  overlapHooks.scheduleUpdate({
    sourceIds: ["hero-text"]
  });
  spatial.flush();

  source.left = 80;
  overlapHooks.scheduleUpdate({
    sourceIds: ["hero-text"]
  });
  spatial.flush();

  assert.deepEqual(calls, [
    "enter",
    "update",
    "leave"
  ]);
});

test("locked overlap target still participates in handled relations", () => {
  const calls = [];
  const spatial = initSpatial();
  const source = makeElement({
    attributes: {
      "data-overlap-source": "hero-text"
    },
    left: 0,
    top: 0,
    width: 20,
    height: 20
  });
  const target = makeElement({
    attributes: {
      "data-editable-interaction": "locked",
      "data-overlap-target": "hero-hitbox"
    },
    left: 5,
    top: 5,
    width: 20,
    height: 20
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: makeRoot([
      source,
      target
    ])
  });

  overlapHooks.registerHook({
    id: "hero-hitbox",
    onEnter() {
      calls.push("enter");
    },
    onLeave() {
      calls.push("leave");
    }
  });

  spatial.flush();

  source.left = 80;
  overlapHooks.scheduleUpdate({
    sourceIds: ["hero-text"]
  });
  spatial.flush();

  assert.deepEqual(calls, [
    "enter",
    "leave"
  ]);
});

function makeRoot(children) {
  return {
    children,
    querySelectorAll(selector) {
      return children.filter((child) => {
        return child.matches(selector);
      });
    },
    matches() {
      return false;
    }
  };
}

function makeElement({
  attributes = {},
  left = 0,
  top = 0,
  width = 10,
  height = 10
} = {}) {
  return {
    left,
    top,
    width,
    height,
    dataset: toDataset(attributes),
    getAttribute(name) {
      return attributes[name] || "";
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attributes, name);
    },
    matches(selector) {
      const match = selector.match(/^\[([a-z-]+)\]$/);

      if (!match) {
        return false;
      }

      return this.hasAttribute(match[1]);
    },
    getBoundingClientRect() {
      return {
        left: this.left,
        top: this.top,
        width: this.width,
        height: this.height,
        right: this.left + this.width,
        bottom: this.top + this.height
      };
    }
  };
}

function toDataset(attributes) {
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
