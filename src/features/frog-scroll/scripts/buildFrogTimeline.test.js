import assert from "node:assert/strict";
import test from "node:test";

import { initFrogPoseController } from "./frogPoseController.js";
import {
  getFrogTimelineLabels,
  initFrogTimeline
} from "./buildFrogTimeline.js";
import { getFrogScrollTuningSnapshot } from "../config/frogScrollTuning.js";
import { getFrogRouteScale } from "./frogProgressMap.js";

test("creates one normalized timeline and one binding ScrollTrigger", () => {
  const context = createContext({ initialProgress: 0.72 });

  assert.equal(context.gsap.timelines.length, 1);
  assert.equal(context.scrollPlugin.instances.length, 1);
  assert.deepEqual(context.gsap.timelines[0].labels, getFrogTimelineLabels());
  assert.equal(context.gsap.timelines[0].tweens.length, 1);
  assert.equal(context.gsap.timelines[0].tweens[0].vars.duration, 1);

  const config = context.scrollPlugin.configs[0];
  assert.equal(config.trigger, context.scene);
  assert.equal(config.start, "top top");
  assert.equal(config.end, "bottom bottom");
  assert.equal(config.scrub, true);
  assert.equal(config.pin, false);
  assert.equal(config.invalidateOnRefresh, true);
  assert.equal(config.animation, context.gsap.timelines[0]);
  assert.equal(context.states.at(-1).progress, 0.72);
});

test("progress deterministically controls pose, blend, route, and motion", () => {
  const context = createContext();

  context.scrollPlugin.update(0);
  assertState(context, { pose: "standing", style: "real", blend: 0 });
  assert.equal(context.actor.style.getPropertyValue("--frog-x"), "888px");

  context.scrollPlugin.update(0.16);
  assertState(context, { pose: "jumping", style: "real", blend: 0 });
  assert.equal(context.actor.style.getPropertyValue("--frog-squash-x"), "0.92");
  assert.equal(context.actor.style.getPropertyValue("--frog-z-index"), "12");
  const zIndexWrites = context.actor.style.getWriteCount("--frog-z-index");
  context.scrollPlugin.update(0.2);
  assert.equal(context.actor.style.getWriteCount("--frog-z-index"), zIndexWrites);

  context.scrollPlugin.update(0.48);
  assertState(context, { pose: "falling", style: "real", blend: 0 });
  assert.equal(context.actor.style.getPropertyValue("--frog-route-scale"), String(getFrogRouteScale({ progress: 0.48 })));

  context.scrollPlugin.update(0.72);
  assertState(context, { pose: "falling", style: "blend", blend: 0.5 });
  assert.equal(context.realLayer.style.getPropertyValue("opacity"), "1");
  assert.equal(context.sketchLayer.style.getPropertyValue("opacity"), "1");
  assert.equal(context.actor.style.getPropertyValue("--frog-z-index"), "7");

  context.scrollPlugin.update(1);
  assertState(context, { pose: "standing", style: "sketch", blend: 1 });
  assert.equal(context.actor.style.getPropertyValue("--frog-x"), "144px");

  context.scrollPlugin.update(0.16);
  assertState(context, { pose: "jumping", style: "real", blend: 0 });
  assert.equal(context.realLayer.style.getPropertyValue("opacity"), "1");
  assert.equal(context.sketchLayer.style.getPropertyValue("opacity"), "1");
});

test("refresh replaces cached geometry without creating duplicate objects", () => {
  const context = createContext();
  context.geometry = createRoute({ startX: 500, landingX: 100 });

  assert.equal(context.controller.refresh(), true);
  assert.equal(context.gsap.timelines.length, 1);
  assert.equal(context.scrollPlugin.instances.length, 1);
  assert.equal(context.gsap.timelines[0].invalidateCount, 1);

  context.scrollPlugin.update(0);
  assert.equal(context.actor.style.getPropertyValue("--frog-x"), "500px");
});

test("destroy kills owned objects and blocks refresh and updates", () => {
  const context = createContext();
  const stateCount = context.states.length;

  context.controller.destroy();
  context.controller.destroy();
  context.scrollPlugin.update(0.8);

  assert.equal(context.scrollPlugin.instances[0].killCount, 1);
  assert.equal(context.gsap.timelines[0].killCount, 1);
  assert.equal(context.controller.refresh(), false);
  assert.equal(context.states.length, stateCount);
});

test("ScrollTrigger settings come from tuning", () => {
  const tuning = JSON.parse(JSON.stringify(getFrogScrollTuningSnapshot()));
  tuning.scrollTrigger = { start: "top 10%", end: "bottom 90%", scrub: 0.5 };
  const context = createContext({ tuning });
  assert.equal(context.scrollPlugin.configs[0].start, "top 10%");
  assert.equal(context.scrollPlugin.configs[0].end, "bottom 90%");
  assert.equal(context.scrollPlugin.configs[0].scrub, 0.5);
});

test("owned trigger accepts a dynamic handoff endpoint", () => {
  const context = createContext({ getScrollEnd: () => "+=964" });
  assert.equal(context.scrollPlugin.configs[0].end(), "+=964");
});

function assertState(context, expected) {
  const state = context.states.at(-1);
  assert.equal(state.pose, expected.pose);
  assert.equal(state.style, expected.style);
  assert.ok(Math.abs(state.styleBlend - expected.blend) < 1e-12);
}

function createContext({ initialProgress = 0, tuning, getScrollEnd } = {}) {
  const actor = new FakeElement();
  const realLayer = new FakeElement();
  const sketchLayer = new FakeElement();
  const gsap = createGsapFake();
  const scrollPlugin = createScrollTriggerFake({ initialProgress });
  const states = [];
  const context = {
    scene: {},
    actor,
    realLayer,
    sketchLayer,
    gsap,
    scrollPlugin,
    states,
    geometry: createRoute({ startX: 888, landingX: 144 })
  };
  const poseController = initFrogPoseController({ actor, realLayer, sketchLayer });
  context.controller = initFrogTimeline({
    scene: context.scene,
    actor,
    realLayer,
    sketchLayer,
    poseController,
    getGeometry() {
      return context.geometry;
    },
    onStateChange(state) {
      states.push(state);
    },
    gsapInstance: gsap,
    ScrollTriggerPlugin: scrollPlugin,
    getScrollEnd,
    tuning
  });

  return context;
}

function createRoute({ startX, landingX }) {
  return {
    start: { x: startX, y: 558 },
    apex: { x: 636, y: 684 },
    descent: { x: 372, y: 1152 },
    landing: { x: landingX, y: 1602 }
  };
}

function createGsapFake() {
  return {
    timelines: [],
    timeline(options) {
      const timeline = {
        options,
        labels: {},
        tweens: [],
        progressValue: 0,
        invalidateCount: 0,
        killCount: 0,
        addLabel(name, position) {
          this.labels[name] = position;
          return this;
        },
        to(target, vars, position) {
          this.tweens.push({ target, vars, position });
          return this;
        },
        progress(value) {
          if (value === undefined) {
            return this.progressValue;
          }
          this.progressValue = value;
          this.options.onUpdate?.();
          return this;
        },
        invalidate() {
          this.invalidateCount += 1;
        },
        kill() {
          this.killCount += 1;
        }
      };
      this.timelines.push(timeline);
      return timeline;
    }
  };
}

function createScrollTriggerFake({ initialProgress }) {
  return {
    configs: [],
    instances: [],
    create(config) {
      const instance = {
        progress: initialProgress,
        killCount: 0,
        refresh() {
          config.onRefreshInit?.();
          config.onUpdate?.(instance);
        },
        kill() {
          this.killCount += 1;
        }
      };
      this.configs.push(config);
      this.instances.push(instance);
      return instance;
    },
    update(progress) {
      const instance = this.instances[0];
      instance.progress = progress;
      this.configs[0].animation.progress(progress);
      this.configs[0].onUpdate?.(instance);
    }
  };
}

class FakeElement {
  constructor() {
    this.attributes = new Map();
    this.style = new FakeStyle();
  }

  getAttribute(name) {
    return this.attributes.get(name) || null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
}

class FakeStyle {
  constructor() {
    this.values = new Map();
    this.writes = [];
  }

  getPropertyValue(name) {
    return this.values.get(name) || "";
  }

  setProperty(name, value) {
    this.values.set(name, String(value));
    this.writes.push(name);
  }

  getWriteCount(name) {
    return this.writes.filter((entry) => entry === name).length;
  }
}
