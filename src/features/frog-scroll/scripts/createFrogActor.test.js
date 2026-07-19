import assert from "node:assert/strict";
import test from "node:test";

import { initFrogActor } from "./createFrogActor.js";

test("applies an inert standing-real scaffold and exposes elements", () => {
  const context = createActorContext();
  const controller = initFrogActor(context);

  assert.equal(controller.applyInitialState({ startPoint: { x: 720, y: 620 } }), true);
  assert.deepEqual(controller.getElements(), context);
  assert.equal(context.actor.getAttribute("data-frog-pose"), "standing");
  assert.equal(context.actor.getAttribute("data-frog-style"), "real");
  assert.equal(context.actor.getAttribute("data-frog-motion"), "full");
  assert.equal(context.actor.style.getPropertyValue("--frog-x"), "720px");
  assert.equal(context.actor.style.getPropertyValue("--frog-y"), "620px");
  assert.equal(context.realLayer.getAttribute("src").endsWith("/frog_standing_real.avif"), true);
  assert.equal(context.sketchLayer.getAttribute("src").endsWith("/frog_standing_scetch.avif"), true);
  assert.equal(context.realLayer.style.getPropertyValue("opacity"), "1");
  assert.equal(context.sketchLayer.style.getPropertyValue("opacity"), "1");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-clip-right"), "0%");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-clip-left"), "100%");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-x-percent"), "-1.9%");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-y-percent"), "-5.4%");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-scale"), "0.9");
});

test("restores sources, styles, and feature attributes exactly once", () => {
  const context = createActorContext();
  context.actor.setAttribute("data-frog-pose", "custom");
  context.actor.style.setProperty("--frog-x", "12px");
  context.realLayer.style.setProperty("opacity", "0.4");
  const controller = initFrogActor(context);

  controller.applyInitialState({ startPoint: { x: 700, y: 500 } });
  controller.destroy();
  controller.destroy();

  assert.equal(context.actor.getAttribute("data-frog-pose"), "custom");
  assert.equal(context.actor.hasAttribute("data-frog-style"), false);
  assert.equal(context.actor.hasAttribute("data-frog-motion"), false);
  assert.equal(context.actor.style.getPropertyValue("--frog-x"), "12px");
  assert.equal(context.actor.style.getPropertyValue("--frog-y"), "");
  assert.equal(context.realLayer.getAttribute("src"), "original-real.avif");
  assert.equal(context.sketchLayer.getAttribute("src"), "original-sketch.avif");
  assert.equal(context.realLayer.style.getPropertyValue("opacity"), "0.4");
  assert.equal(context.sketchLayer.style.getPropertyValue("opacity"), "");
  assert.equal(controller.applyInitialState({ startPoint: { x: 1, y: 1 } }), false);
});

test("missing actor elements return a safe inert API", () => {
  const controller = initFrogActor();

  assert.equal(controller.applyInitialState(), false);
  assert.deepEqual(controller.getElements(), {
    actor: null,
    viewport: null,
    realLayer: null,
    sketchLayer: null
  });
  controller.destroy();
});

function createActorContext() {
  return {
    actor: new FakeElement(),
    viewport: new FakeElement(),
    realLayer: new FakeElement({ src: "original-real.avif" }),
    sketchLayer: new FakeElement({ src: "original-sketch.avif" })
  };
}

class FakeElement {
  constructor(attributes = {}) {
    this.attributes = new Map(Object.entries(attributes));
    this.style = new FakeStyle();
  }

  getAttribute(name) {
    return this.attributes.get(name) || null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }
}

class FakeStyle {
  constructor() {
    this.values = new Map();
  }

  getPropertyValue(name) {
    return this.values.get(name) || "";
  }

  setProperty(name, value) {
    this.values.set(name, String(value));
  }

  removeProperty(name) {
    this.values.delete(name);
  }
}
