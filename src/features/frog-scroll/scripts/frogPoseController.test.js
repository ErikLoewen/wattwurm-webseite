import assert from "node:assert/strict";
import test from "node:test";

import { initFrogPoseController } from "./frogPoseController.js";
import { getFrogScrollTuningSnapshot } from "../config/frogScrollTuning.js";

test("pose changes update both synchronized layers and corrections", () => {
  const context = createContext();
  const controller = initFrogPoseController(context);

  assert.equal(controller.setPose({ pose: "jumping" }), true);
  assert.equal(controller.getPose(), "jumping");
  assert.equal(context.actor.getAttribute("data-frog-pose"), "jumping");
  assert.equal(context.realLayer.getAttribute("src").endsWith("/frog_jumping_real.avif"), true);
  assert.equal(context.sketchLayer.getAttribute("src").endsWith("/frog_jumping_scetch.avif"), true);
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-x-percent"), "0.4%");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-scale"), "1");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-flip-x"), "-1");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-flip-x"), "-1");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-flip-y"), "1");

  assert.equal(controller.setPose({ pose: "falling" }), true);
  assert.equal(context.realLayer.getAttribute("src").endsWith("/frog_falling_real.avif"), true);
  assert.equal(context.sketchLayer.getAttribute("src").endsWith("/frog_falling_scetch.avif"), true);
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-y-percent"), "2.4%");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-scale"), "1.18");
  assert.equal(context.sketchLayer.style.getPropertyValue("--frog-layer-scale"), "1.19");
});

test("duplicate and invalid pose writes are skipped", () => {
  const context = createContext();
  const controller = initFrogPoseController(context);

  assert.equal(controller.setPose({ pose: "standing" }), true);
  const realWrites = context.realLayer.sourceWrites;
  const sketchWrites = context.sketchLayer.sourceWrites;
  assert.equal(controller.setPose({ pose: "standing" }), false);
  assert.equal(controller.setPose({ pose: "swimming" }), false);
  assert.equal(context.realLayer.sourceWrites, realWrites);
  assert.equal(context.sketchLayer.sourceWrites, sketchWrites);
});

test("destroy prevents later pose writes", () => {
  const context = createContext();
  const controller = initFrogPoseController(context);

  controller.setPose({ pose: "standing" });
  controller.destroy();
  assert.equal(controller.setPose({ pose: "jumping" }), false);
  assert.equal(controller.getPose(), null);
});

test("X and Y flips preserve translation, scale, and rotation corrections", () => {
  const context = createContext();
  const tuning = JSON.parse(JSON.stringify(getFrogScrollTuningSnapshot()));
  tuning.poses.jumping.real = {
    flipX: true,
    flipY: true,
    xPercent: 3,
    yPercent: -4,
    scale: 1.2,
    rotateDeg: 6
  };
  const controller = initFrogPoseController({ ...context, tuning });
  controller.setPose({ pose: "jumping" });
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-flip-x"), "-1");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-flip-y"), "-1");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-x-percent"), "3%");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-y-percent"), "-4%");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-scale"), "1.2");
  assert.equal(context.realLayer.style.getPropertyValue("--frog-layer-rotate"), "6deg");
});

function createContext() {
  return {
    actor: new FakeElement(),
    realLayer: new FakeElement(),
    sketchLayer: new FakeElement()
  };
}

class FakeElement {
  constructor() {
    this.attributes = new Map();
    this.style = new FakeStyle();
    this.sourceWrites = 0;
  }

  getAttribute(name) {
    return this.attributes.get(name) || null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === "src") {
      this.sourceWrites += 1;
    }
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
}
