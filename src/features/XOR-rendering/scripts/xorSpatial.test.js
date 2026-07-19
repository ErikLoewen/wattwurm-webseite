import assert from "node:assert/strict";
import test from "node:test";

import { initSpatial } from "../../../core/spatial/index.js";
import { initXorSpatial } from "./xorSpatial.js";

test("xor reads xor-text ids from spatial", () => {
  const spatial = initSpatial();
  const textElement = makeEditableTextElement();
  const xorSpatial = initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {}
  });

  spatial.registerItem({
    id: "editable:1",
    roles: ["editable-element", "xor-text"],
    element: textElement
  });
  spatial.scheduleUpdate({
    ids: ["editable:1"]
  });
  spatial.flush();

  assert.deepEqual(xorSpatial.getTextItems(), [
    {
      id: "editable:1",
      element: textElement,
      rect: {
        x: 20,
        y: 30,
        left: 20,
        top: 30,
        width: 80,
        height: 24,
        right: 100,
        bottom: 54
      }
    }
  ]);
});

test("xor keeps locked editable text renderable", () => {
  const spatial = initSpatial();
  const textElement = makeEditableTextElement({
    editableInteraction: "locked"
  });
  const xorSpatial = initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {}
  });

  spatial.registerItem({
    id: "editable:locked",
    roles: ["editable-element", "xor-text"],
    element: textElement
  });
  spatial.scheduleUpdate({
    ids: ["editable:locked"]
  });
  spatial.flush();

  assert.equal(xorSpatial.getTextItems()[0].element, textElement);
});

test("xor reads non-editable xor-text items from spatial", () => {
  const spatial = initSpatial();
  const toolbarTextElement = makeXorUiTextElement();
  const xorSpatial = initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {}
  });

  spatial.registerItem({
    id: "font-toolbar:name",
    roles: ["xor-text"],
    element: toolbarTextElement
  });
  spatial.scheduleUpdate({
    ids: ["font-toolbar:name"]
  });
  spatial.flush();

  assert.deepEqual(xorSpatial.getTextItems(), [
    {
      id: "font-toolbar:name",
      element: toolbarTextElement,
      rect: {
        x: 20,
        y: 30,
        left: 20,
        top: 30,
        width: 80,
        height: 24,
        right: 100,
        bottom: 54
      }
    }
  ]);
});

test("xor uses getRect for text bounds", () => {
  const spatial = initSpatial();
  const xorSpatial = initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {}
  });

  spatial.registerItem({
    id: "editable:2",
    roles: ["editable-element", "xor-text"],
    element: makeEditableTextElement()
  });
  spatial.scheduleUpdate({
    ids: ["editable:2"]
  });
  spatial.flush();

  assert.deepEqual(
    xorSpatial.getTextItems()[0].rect,
    spatial.getRect("editable:2")
  );
});

test("xor schedules render on relevant items-updated event", () => {
  const spatial = initSpatial();
  let renderCalls = 0;

  initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {
      renderCalls += 1;
    }
  });

  spatial.registerItem({
    id: "editable:3",
    roles: ["editable-element", "xor-text"],
    element: makeEditableTextElement()
  });
  spatial.scheduleUpdate({
    ids: ["editable:3"]
  });
  spatial.flush();

  assert.equal(renderCalls, 1);
});

test("xor ignores unrelated role updates", () => {
  const spatial = initSpatial();
  let renderCalls = 0;

  initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {
      renderCalls += 1;
    }
  });

  spatial.flush();
  renderCalls = 0;

  spatial.registerItem({
    id: "other:1",
    roles: ["font-toolbar"],
    element: makeRootElement()
  });
  spatial.scheduleUpdate({
    ids: ["other:1"]
  });
  spatial.flush();

  assert.equal(renderCalls, 0);
});

test("destroy unsubscribes from spatial events", () => {
  const spatial = initSpatial();
  let renderCalls = 0;
  const xorSpatial = initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {
      renderCalls += 1;
    }
  });

  renderCalls = 0;
  xorSpatial.destroy();

  spatial.registerItem({
    id: "editable:4",
    roles: ["editable-element", "xor-text"],
    element: makeEditableTextElement()
  });
  spatial.scheduleUpdate({
    ids: ["editable:4"]
  });
  spatial.flush();

  assert.equal(renderCalls, 0);
});

test("flushGeometry refreshes current xor text rects without extra render", () => {
  const spatial = initSpatial();
  let renderCalls = 0;
  const textElement = makeEditableTextElement();
  const xorSpatial = initXorSpatial({
    spatial,
    root: makeRootElement(),
    scheduleRender() {
      renderCalls += 1;
    }
  });

  spatial.registerItem({
    id: "editable:5",
    roles: ["editable-element", "xor-text"],
    element: textElement
  });

  xorSpatial.flushGeometry();

  textElement.getBoundingClientRect = function getBoundingClientRect() {
    return {
      left: 40,
      top: 50,
      width: 80,
      height: 24,
      right: 120,
      bottom: 74
    };
  };

  renderCalls = 0;
  xorSpatial.flushGeometry();

  assert.deepEqual(xorSpatial.getTextItems()[0].rect, {
    x: 40,
    y: 50,
    left: 40,
    top: 50,
    width: 80,
    height: 24,
    right: 120,
    bottom: 74
  });
  assert.equal(renderCalls, 0);
});

function makeRootElement() {
  return {
    dataset: {},
    style: {},
    getBoundingClientRect() {
      return {
        left: 10,
        top: 20,
        width: 320,
        height: 180,
        right: 330,
        bottom: 200
      };
    }
  };
}

function makeEditableTextElement(dataset = {}) {
  return {
    dataset: {
      editableKind: "text",
      xorText: "true",
      ...dataset
    },
    getBoundingClientRect() {
      return {
        left: 20,
        top: 30,
        width: 80,
        height: 24,
        right: 100,
        bottom: 54
      };
    }
  };
}

function makeXorUiTextElement() {
  return {
    dataset: {
      xorText: "true"
    },
    getBoundingClientRect() {
      return {
        left: 20,
        top: 30,
        width: 80,
        height: 24,
        right: 100,
        bottom: 54
      };
    }
  };
}
