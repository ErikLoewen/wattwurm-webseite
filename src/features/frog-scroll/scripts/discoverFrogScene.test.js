import assert from "node:assert/strict";
import test from "node:test";

import { discoverFrogScene } from "./discoverFrogScene.js";

test("discovers a valid scene and all required direct children", () => {
  const context = createScene();
  const result = discoverFrogScene({ root: context.scene });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.elements.hero, context.hero);
  assert.equal(result.elements.landingSection, context.landingSection);
  assert.equal(result.elements.actor, context.actor);
  assert.equal(result.elements.viewport, context.viewport);
  assert.equal(result.elements.realLayer, context.realLayer);
  assert.equal(result.elements.sketchLayer, context.sketchLayer);
});

test("reports each missing required scene element", () => {
  const cases = [
    ["scene", "Missing frog scene."],
    ["hero", "Missing frog hero."],
    ["landingSection", "Missing frog landing section."],
    ["actor", "Missing frog actor."],
    ["viewport", "Missing frog viewport."],
    ["realLayer", "Missing frog real layer."],
    ["sketchLayer", "Missing frog sketch layer."]
  ];

  cases.forEach(([missing, message]) => {
    const context = createScene({ missing });
    const result = discoverFrogScene({ root: missing === "scene" ? null : context.scene });
    assert.equal(result.valid, false);
    assert.equal(result.errors.includes(message), true);
  });
});

test("rejects invalid direct-child relationships", () => {
  ["hero", "landingSection", "viewport", "realLayer", "sketchLayer"].forEach((name) => {
    const context = createScene();
    context[name].parentElement = new FakeElement();
    const result = discoverFrogScene({ root: context.scene });
    assert.equal(result.valid, false, name);
    assert.equal(result.errors.some((error) => error.includes("direct child")), true, name);
  });
});

function createScene({ missing = "" } = {}) {
  const scene = new FakeElement({ scene: true });
  const hero = new FakeElement({ parentElement: scene });
  const landingSection = new FakeElement({ parentElement: scene });
  const actor = new FakeElement({ parentElement: scene });
  const viewport = new FakeElement({ parentElement: actor });
  const realLayer = new FakeElement({ parentElement: viewport });
  const sketchLayer = new FakeElement({ parentElement: viewport });
  const elements = { scene, hero, landingSection, actor, viewport, realLayer, sketchLayer };

  scene.selectors.set(".hero-section", missing === "hero" ? null : hero);
  scene.selectors.set("[data-frog-landing-section]", missing === "landingSection" ? null : landingSection);
  scene.selectors.set("[data-frog-actor]", missing === "actor" ? null : actor);
  actor.selectors.set(".frog-scroll__viewport", missing === "viewport" ? null : viewport);
  viewport.selectors.set(".frog-scroll__layer--real", missing === "realLayer" ? null : realLayer);
  viewport.selectors.set(".frog-scroll__layer--sketch", missing === "sketchLayer" ? null : sketchLayer);

  return elements;
}

class FakeElement {
  constructor({ scene = false, parentElement = null } = {}) {
    this.scene = scene;
    this.parentElement = parentElement;
    this.selectors = new Map();
  }

  matches(selector) {
    return selector === "[data-frog-scene]" && this.scene;
  }

  querySelector(selector) {
    return this.selectors.get(selector) || null;
  }
}
