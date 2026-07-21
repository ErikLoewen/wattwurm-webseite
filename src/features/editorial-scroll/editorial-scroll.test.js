import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { URL } from "node:url";

import {
  getHorizontalProgress,
  getHorizontalTravel,
  getTotalScrollDistance,
  initEditorialScrollMotion
} from "./scripts/editorialScrollMotion.js";
import { FROG_HANDOFF_TUNING } from "../frog-handoff/config/frogHandoffTuning.js";

test("production markup contains one track with four ordered panels", async () => {
  const html = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
  const section = html.match(/<section class="editorial-scroll"[\s\S]*?<\/section>/)?.[0] || "";

  assert.equal((section.match(/data-editorial-scroll-track/g) || []).length, 1);
  assert.equal((section.match(/class="editorial-scroll__panel(?:\s[^"]*)?"/g) || []).length, 4);
  assert.doesNotMatch(section, /https?:\/\//);
});

test("travel and ScrollTrigger end are measured again after refresh", () => {
  const track = { scrollWidth: 2600 };
  const windowObject = createWindow({ width: 1000, matches: true });
  const gsap = createGsapFake();
  const feature = initEditorialScrollMotion({
    root: {},
    track,
    windowObject,
    gsapInstance: gsap,
    tuning: FROG_HANDOFF_TUNING
  });

  assert.equal(getHorizontalTravel({ track, windowObject }), 1600);
  assert.equal(gsap.animations.length, 1);
  assert.equal(gsap.animations[0].vars.x(), -1600);
  assert.equal(gsap.animations[0].vars.scrollTrigger.end(), "+=1696");
  assert.equal(gsap.animations[0].vars.ease(0), 0);
  assert.equal(gsap.animations[0].vars.ease(96 / 1696), 0);
  assert.ok(gsap.animations[0].vars.ease(97 / 1696) > 0);
  assert.equal(gsap.animations[0].vars.ease(1), 1);
  assert.equal(gsap.animations[0].vars.scrollTrigger.pin, true);
  assert.equal(gsap.animations[0].vars.scrollTrigger.invalidateOnRefresh, true);

  track.scrollWidth = 3000;
  windowObject.innerWidth = 1200;
  feature.refresh();

  assert.equal(gsap.animations.length, 2);
  assert.equal(gsap.animations[1].vars.x(), -1800);
  assert.equal(gsap.animations[1].vars.scrollTrigger.end(), "+=1896");
  assert.equal(gsap.animations[0].killCount, 1);
});

test("destroy removes listeners, animation, context, and transform", () => {
  const track = { scrollWidth: 2000 };
  const windowObject = createWindow({ width: 1000, matches: true });
  const gsap = createGsapFake();
  const feature = initEditorialScrollMotion({
    root: {}, track, windowObject, gsapInstance: gsap, tuning: FROG_HANDOFF_TUNING
  });

  assert.equal(feature.destroy(), true);
  assert.equal(feature.destroy(), false);
  assert.equal(gsap.animations[0].killCount, 1);
  assert.equal(gsap.contexts[0].revertCount, 1);
  assert.deepEqual(gsap.setCalls.at(-1), [track, { clearProps: "transform" }]);
  assert.equal(windowObject.media.listenerCount(), 0);
});

test("reduced motion does not create a pinned scrub animation", () => {
  const windowObject = createWindow({ width: 1200, matches: false });
  const gsap = createGsapFake();
  const feature = initEditorialScrollMotion({
    root: {},
    track: { scrollWidth: 2400 },
    windowObject,
    gsapInstance: gsap,
    tuning: FROG_HANDOFF_TUNING
  });

  assert.equal(gsap.animations.length, 0);
  windowObject.media.emit(true);
  assert.equal(gsap.animations.length, 1);
  windowObject.media.emit(false);
  assert.equal(gsap.animations[0].killCount, 1);
  feature.destroy();
});

test("handoff mapping holds, reverses, and keeps the final panel reachable", () => {
  const hold = FROG_HANDOFF_TUNING.handoff.preHorizontalHoldPx;
  const travel = 1600;
  assert.equal(getHorizontalProgress({
    consumedScrollDistance: hold - 1,
    horizontalTravelDistance: travel,
    preHorizontalHoldPx: hold
  }), 0);
  assert.equal(getHorizontalProgress({
    consumedScrollDistance: hold,
    horizontalTravelDistance: travel,
    preHorizontalHoldPx: hold
  }), 0);
  assert.equal(getHorizontalProgress({
    consumedScrollDistance: hold + travel / 2,
    horizontalTravelDistance: travel,
    preHorizontalHoldPx: hold
  }), 0.5);
  assert.equal(getHorizontalProgress({
    consumedScrollDistance: hold + travel,
    horizontalTravelDistance: travel,
    preHorizontalHoldPx: hold
  }), 1);
  assert.equal(getTotalScrollDistance({
    track: { scrollWidth: 2600 },
    windowObject: { innerWidth: 1000 },
    tuning: FROG_HANDOFF_TUNING
  }), 1696);
});

test("one authoritative snapshot exposes the exact visual track X", () => {
  const track = { scrollWidth: 2600 };
  const viewport = { clientWidth: 1000 };
  const windowObject = createWindow({ width: 1200, matches: true });
  const gsap = createGsapFake();
  const feature = initEditorialScrollMotion({
    root: {},
    track,
    viewport,
    windowObject,
    gsapInstance: gsap,
    tuning: FROG_HANDOFF_TUNING
  });
  const snapshots = [];
  feature.subscribe((state) => snapshots.push(state));
  const config = gsap.animations[0].vars.scrollTrigger;
  const rawProgress = (96 + 800) / 1696;
  config.onEnter({ progress: 0 });
  config.onUpdate({ progress: rawProgress });

  const state = feature.getState();
  assert.equal(state.progress, 0.5);
  assert.equal(state.travelPx, 1600);
  assert.equal(state.trackX, -800);
  assert.equal(state.viewportWidth, 1000);
  assert.equal(state.trackWidth, 2600);
  assert.equal(state.active, true);
  assert.equal(snapshots.at(-1), state);

  config.onLeave();
  assert.equal(feature.getState().trackX, -1600);
  assert.equal(feature.getState().active, false);

  config.onEnterBack({ progress: 1 });
  assert.equal(feature.getState().transition, "enter-back");
  config.onUpdate({ progress: 0.9 });
  assert.equal(feature.getState().transition, null);
});

function createWindow({ width, matches }) {
  const listeners = new Set();
  const media = {
    matches,
    addEventListener(_name, listener) {
      listeners.add(listener);
    },
    removeEventListener(_name, listener) {
      listeners.delete(listener);
    },
    emit(nextMatches) {
      this.matches = nextMatches;
      for (const listener of listeners) listener({ matches: nextMatches });
    },
    listenerCount() {
      return listeners.size;
    }
  };

  return {
    innerWidth: width,
    media,
    matchMedia() {
      return media;
    }
  };
}

function createGsapFake() {
  const animations = [];
  const contexts = [];
  const setCalls = [];

  return {
    animations,
    contexts,
    setCalls,
    context(callback) {
      const context = {
        revertCount: 0,
        revert() {
          this.revertCount += 1;
        }
      };
      contexts.push(context);
      callback();
      return context;
    },
    to(_target, vars) {
      const animation = {
        vars,
        killCount: 0,
        kill() {
          this.killCount += 1;
        }
      };
      animations.push(animation);
      return animation;
    },
    set(...args) {
      setCalls.push(args);
    }
  };
}
