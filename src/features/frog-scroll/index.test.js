import assert from "node:assert/strict";
import test from "node:test";

import { initFrogScroll } from "./index.js";
import { getFrogScrollTuningSnapshot } from "./config/frogScrollTuning.js";
import { getFrogRouteScale } from "./scripts/frogProgressMap.js";

test("feature initializes from current progress and returns isolated state snapshots", () => {
  const context = createFeatureContext({ initialProgress: 0.72 });
  const feature = initFrogScroll({
    root: context.scene,
    windowObject: { innerWidth: 1200, innerHeight: 900 },
    ImageConstructor: FakeImage,
    gsapInstance: context.gsap,
    ScrollTriggerPlugin: context.scrollPlugin
  });
  const state = feature.getState();

  assert.equal(context.gsap.timelines.length, 1);
  assert.equal(context.scrollPlugin.instances.length, 1);
  assert.equal(state.initialized, true);
  assert.equal(state.destroyed, false);
  assert.equal(state.reducedMotion, false);
  assert.equal(state.progress, 0.72);
  assert.equal(state.phase, "style-transition");
  assert.equal(state.pose, "falling");
  assert.equal(state.style, "blend");
  assert.equal(state.zIndex, 7);
  assert.ok(Math.abs(state.styleBlend - 0.5) < 1e-12);
  assert.equal(state.realOpacity, 0.5);
  assert.equal(state.sketchOpacity, 0.5);
  assert.equal(typeof state.routePoint.x, "number");
  assert.ok(Math.abs(state.routeScale - getFrogRouteScale({ progress: 0.72 })) < 1e-12);
  assert.equal(state.diagnostics.lifecycle, "active");
  assert.equal(state.diagnostics.reducedMotion, false);
  assert.equal(context.actor.style.getPropertyValue("--frog-actor-size"), "clamp(160px, 28vw, 420px)");
  assert.deepEqual(state.diagnostics.entries, [
    { code: "reduced-motion-mode", detail: false }
  ]);
  assert.notEqual(feature.getState(), state);
  assert.equal(Object.isFrozen(state), true);
  assert.equal(Object.isFrozen(state.routePoint), true);
});

test("reverse updates all public and visual state without duplicate objects", () => {
  const context = createFeatureContext({ initialProgress: 1 });
  const feature = initFrogScroll({
    root: context.scene,
    windowObject: { innerWidth: 1200, innerHeight: 900 },
    ImageConstructor: FakeImage,
    gsapInstance: context.gsap,
    ScrollTriggerPlugin: context.scrollPlugin
  });

  assert.equal(feature.getState().pose, "standing");
  assert.equal(feature.getState().style, "sketch");
  context.scrollPlugin.update(0.16);
  assert.equal(feature.getState().pose, "jumping");
  assert.equal(feature.getState().style, "real");
  assert.equal(context.realLayer.style.getPropertyValue("opacity"), "1");
  assert.equal(context.sketchLayer.style.getPropertyValue("opacity"), "1");

  feature.refresh();
  assert.equal(context.gsap.timelines.length, 1);
  assert.equal(context.scrollPlugin.instances.length, 1);
});

test("destroy kills motion, restores scaffold, and blocks later updates", () => {
  const context = createFeatureContext({ initialProgress: 0.48 });
  context.actor.style.setProperty("--frog-z-index", "3");
  const feature = initFrogScroll({
    root: context.scene,
    windowObject: { innerWidth: 1200, innerHeight: 900 },
    ImageConstructor: FakeImage,
    gsapInstance: context.gsap,
    ScrollTriggerPlugin: context.scrollPlugin
  });

  feature.destroy();
  feature.destroy();
  const state = feature.getState();
  context.scrollPlugin.update(0.8);

  assert.equal(state.destroyed, true);
  assert.equal(context.gsap.timelines[0].killCount, 1);
  assert.equal(context.scrollPlugin.instances[0].killCount, 1);
  assert.equal(feature.refresh(), false);
  assert.equal(context.actor.hasAttribute("data-frog-pose"), false);
  assert.equal(context.actor.style.getPropertyValue("--frog-x"), "");
  assert.equal(context.actor.style.getPropertyValue("--frog-z-index"), "3");
  assert.equal(context.actor.style.getPropertyValue("--frog-actor-size"), "");
  assert.equal(context.realLayer.getAttribute("src"), "initial-real.avif");
  assert.equal(context.sketchLayer.getAttribute("src"), "initial-sketch.avif");
  const afterRefresh = feature.getState();
  assert.equal(afterRefresh.progress, state.progress);
  assert.equal(afterRefresh.pose, state.pose);
  assert.equal(afterRefresh.diagnostics.entries.at(-1).code, "post-destroy-operation");
});

test("reduced motion owns one static trigger and mode switches replace it", () => {
  const context = createFeatureContext({ initialProgress: 0 });
  const media = createMediaQuery(true);
  const windowObject = {
    innerWidth: 1200,
    innerHeight: 900,
    matchMedia() {
      return media;
    }
  };
  const feature = initFrogScroll({
    root: context.scene,
    windowObject,
    ImageConstructor: FakeImage,
    gsapInstance: context.gsap,
    ScrollTriggerPlugin: context.scrollPlugin
  });

  assert.equal(context.gsap.timelines.length, 0);
  assert.equal(context.scrollPlugin.instances.length, 1);
  assert.equal(context.scrollPlugin.configs[0].animation, undefined);
  assert.equal(context.scrollPlugin.configs[0].scrub, undefined);
  assert.equal(feature.getState().reducedMotion, true);
  assert.equal(feature.getState().style, "real");

  context.scrollPlugin.update(1);
  assert.equal(feature.getState().style, "sketch");
  assert.equal(feature.getState().pose, "standing");
  assert.deepEqual(feature.getState().squash, { scaleX: 1, scaleY: 1 });
  assert.equal(feature.getState().rotation, 0);

  media.emit(false);
  assert.equal(context.scrollPlugin.activeCount(), 1);
  assert.equal(context.gsap.timelines.length, 1);
  assert.equal(context.scrollPlugin.instances[0].killCount, 1);
  assert.equal(feature.getState().reducedMotion, false);

  media.emit(true);
  assert.equal(context.scrollPlugin.activeCount(), 1);
  assert.equal(context.gsap.timelines[0].killCount, 1);
  assert.equal(feature.getState().reducedMotion, true);

  feature.destroy();
  assert.equal(media.listenerCount(), 0);
  media.emit(false);
  assert.equal(context.scrollPlugin.activeCount(), 0);
  assert.equal(context.gsap.timelines.length, 1);
});

test("duplicate initialization is inert and destroy allows reinitialization", () => {
  const context = createFeatureContext({ initialProgress: 0 });
  const options = {
    root: context.scene,
    windowObject: { innerWidth: 1200, innerHeight: 900 },
    ImageConstructor: FakeImage,
    gsapInstance: context.gsap,
    ScrollTriggerPlugin: context.scrollPlugin
  };
  const first = initFrogScroll(options);
  const duplicate = initFrogScroll(options);

  assert.equal(first.getState().initialized, true);
  assert.equal(duplicate.getState().initialized, false);
  assert.equal(
    duplicate.getState().diagnostics.entries.some((entry) => entry.code === "duplicate-initialization"),
    true
  );
  assert.equal(context.gsap.timelines.length, 1);
  assert.equal(context.scrollPlugin.instances.length, 1);

  first.destroy();
  const reinitialized = initFrogScroll(options);
  assert.equal(reinitialized.getState().initialized, true);
  assert.equal(context.gsap.timelines.length, 2);
  assert.equal(context.scrollPlugin.activeCount(), 1);
  reinitialized.destroy();
});

test("invalid tuning returns the unchanged inert public API with diagnostics", () => {
  const context = createFeatureContext({ initialProgress: 0 });
  const tuning = JSON.parse(JSON.stringify(getFrogScrollTuningSnapshot()));
  tuning.phases.jumpEnd = tuning.phases.anticipationEnd;
  const feature = initFrogScroll({
    root: context.scene,
    windowObject: { innerWidth: 1200, innerHeight: 900 },
    ImageConstructor: FakeImage,
    gsapInstance: context.gsap,
    ScrollTriggerPlugin: context.scrollPlugin,
    tuning
  });
  assert.deepEqual(Object.keys(feature).sort(), ["destroy", "getState", "refresh"]);
  assert.equal(feature.getState().initialized, false);
  assert.equal(feature.getState().diagnostics.entries[0].code, "invalid-configuration");
  assert.equal(context.gsap.timelines.length, 0);
  assert.equal(context.scrollPlugin.instances.length, 0);
});

function createFeatureContext({ initialProgress }) {
  const scene = new FakeElement({ scene: true, rect: { width: 1200, height: 1800 } });
  const hero = new FakeElement({ parentElement: scene, rect: { width: 1200, height: 900 } });
  const landingSection = new FakeElement({ parentElement: scene, rect: { width: 1200, height: 900 } });
  const actor = new FakeElement({ parentElement: scene, rect: { width: 200, height: 200 } });
  const viewport = new FakeElement({ parentElement: actor });
  const realLayer = new FakeElement({ parentElement: viewport, src: "initial-real.avif" });
  const sketchLayer = new FakeElement({ parentElement: viewport, src: "initial-sketch.avif" });

  scene.selectors.set(".hero-section", hero);
  scene.selectors.set("[data-frog-landing-section]", landingSection);
  scene.selectors.set("[data-frog-actor]", actor);
  actor.selectors.set(".frog-scroll__viewport", viewport);
  viewport.selectors.set(".frog-scroll__layer--real", realLayer);
  viewport.selectors.set(".frog-scroll__layer--sketch", sketchLayer);

  return {
    scene,
    actor,
    realLayer,
    sketchLayer,
    gsap: createGsapFake(),
    scrollPlugin: createScrollTriggerFake({ initialProgress })
  };
}

function createGsapFake() {
  return {
    timelines: [],
    timeline(options) {
      const value = {
        options,
        progressValue: 0,
        killCount: 0,
        addLabel() {
          return this;
        },
        to() {
          return this;
        },
        progress(progress) {
          if (progress === undefined) {
            return this.progressValue;
          }
          this.progressValue = progress;
          options.onUpdate?.();
          return this;
        },
        invalidate() {},
        kill() {
          this.killCount += 1;
        }
      };
      this.timelines.push(value);
      return value;
    }
  };
}

function createScrollTriggerFake({ initialProgress }) {
  const fake = {
    configs: [],
    instances: [],
    currentProgress: initialProgress,
    create(config) {
      const instance = {
        progress: this.currentProgress,
        killCount: 0,
        killed: false,
        refresh() {
          config.onRefreshInit?.();
          config.onUpdate?.(instance);
        },
        kill() {
          this.killCount += 1;
          this.killed = true;
        }
      };
      this.configs.push(config);
      this.instances.push(instance);
      return instance;
    },
    update(progress) {
      this.currentProgress = progress;
      const instance = this.instances.findLast((item) => !item.killed);
      if (!instance) {
        return;
      }
      instance.progress = progress;
      const index = this.instances.indexOf(instance);
      this.configs[index].animation?.progress(progress);
      this.configs[index].onUpdate?.(instance);
    },
    activeCount() {
      return this.instances.filter((instance) => !instance.killed).length;
    }
  };
  return fake;
}

class FakeElement {
  constructor({ scene = false, parentElement = null, rect = {}, src = "" } = {}) {
    this.scene = scene;
    this.parentElement = parentElement;
    this.rect = rect;
    this.selectors = new Map();
    this.attributes = new Map(src ? [["src", src]] : []);
    this.style = new FakeStyle();
  }

  matches(selector) {
    return selector === "[data-frog-scene]" && this.scene;
  }

  querySelector(selector) {
    return this.selectors.get(selector) || null;
  }

  getBoundingClientRect() {
    return this.rect;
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

class FakeImage {
  addEventListener() {}
  removeEventListener() {}
  decode() {
    return Promise.resolve();
  }
}

function createMediaQuery(initialMatches) {
  return {
    matches: initialMatches,
    listener: null,
    addEventListener(name, listener) {
      if (name === "change") {
        this.listener = listener;
      }
    },
    removeEventListener(name, listener) {
      if (name === "change" && this.listener === listener) {
        this.listener = null;
      }
    },
    emit(matches) {
      this.matches = matches;
      this.listener?.({ matches });
    },
    listenerCount() {
      return this.listener ? 1 : 0;
    }
  };
}
