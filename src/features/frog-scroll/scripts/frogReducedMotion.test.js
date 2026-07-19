import assert from "node:assert/strict";
import test from "node:test";

import {
  initFrogReducedMotion,
  initReducedMotionTrigger
} from "./frogReducedMotion.js";

test("media query reports initial mode, changes live, and cleans up", () => {
  const media = createMediaQuery(true);
  const changes = [];
  const controller = initFrogReducedMotion({
    windowObject: {
      matchMedia(query) {
        assert.equal(query, "(prefers-reduced-motion: reduce)");
        return media;
      }
    },
    onChange(value) {
      changes.push(value);
    }
  });

  assert.equal(controller.isReduced(), true);
  media.emit(false);
  media.emit(false);
  assert.deepEqual(changes, [{ reducedMotion: false }]);
  controller.destroy();
  controller.destroy();
  media.emit(true);
  assert.equal(media.listener, null);
  assert.deepEqual(changes, [{ reducedMotion: false }]);
});

test("static trigger switches only between start and landing states", () => {
  const plugin = createTriggerFake(0);
  const states = [];
  const route = {
    start: { x: 700, y: 500 },
    landing: { x: 120, y: 1500 }
  };
  const controller = initReducedMotionTrigger({
    scene: {},
    getGeometry() {
      return { route, boundaryProgress: 1 };
    },
    onStateChange(state) {
      states.push(state);
    },
    ScrollTriggerPlugin: plugin
  });

  assert.equal(controller.initialized, true);
  assert.equal(plugin.instances.length, 1);
  assert.equal(plugin.configs[0].animation, undefined);
  assert.equal(plugin.configs[0].scrub, undefined);
  assert.equal(states.at(-1).style, "real");
  assert.deepEqual(states.at(-1).routePoint, route.start);

  plugin.update(0.99);
  assert.equal(states.at(-1).style, "real");
  plugin.update(1);
  assert.equal(states.at(-1).style, "sketch");
  assert.deepEqual(states.at(-1).routePoint, route.landing);
  assert.equal(states.at(-1).routeScale, 1);
  assert.deepEqual(states.at(-1).squash, { scaleX: 1, scaleY: 1 });
  assert.equal(states.at(-1).rotation, 0);
});

test("reduced refresh replaces geometry without creating a timeline or trigger", () => {
  const plugin = createTriggerFake(1);
  let geometry = {
    route: { start: { x: 700, y: 500 }, landing: { x: 120, y: 1500 } },
    boundaryProgress: 1
  };
  const states = [];
  const controller = initReducedMotionTrigger({
    scene: {},
    getGeometry() {
      return geometry;
    },
    onStateChange(state) {
      states.push(state);
    },
    ScrollTriggerPlugin: plugin
  });
  geometry = {
    route: { start: { x: 600, y: 400 }, landing: { x: 90, y: 1200 } },
    boundaryProgress: 1
  };

  assert.equal(controller.refresh(), true);
  assert.equal(plugin.instances.length, 1);
  assert.deepEqual(states.at(-1).routePoint, { x: 90, y: 1200 });
  controller.destroy();
  controller.destroy();
  plugin.update(0);
  assert.equal(plugin.instances[0].killCount, 1);
  assert.equal(controller.refresh(), false);
});

function createMediaQuery(matches) {
  return {
    matches,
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
    emit(nextMatches) {
      this.matches = nextMatches;
      this.listener?.({ matches: nextMatches });
    }
  };
}

function createTriggerFake(initialProgress) {
  return {
    configs: [],
    instances: [],
    create(config) {
      const instance = {
        progress: initialProgress,
        killed: false,
        killCount: 0,
        refresh() {
          config.onRefreshInit?.();
          config.onUpdate?.(instance);
        },
        kill() {
          this.killed = true;
          this.killCount += 1;
        }
      };
      this.configs.push(config);
      this.instances.push(instance);
      return instance;
    },
    update(progress) {
      const instance = this.instances[0];
      if (!instance.killed) {
        instance.progress = progress;
        this.configs[0].onUpdate?.(instance);
      }
    }
  };
}
