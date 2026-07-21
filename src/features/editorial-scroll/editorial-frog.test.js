import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { URL } from "node:url";

import { FROG_HANDOFF_TUNING } from "../frog-handoff/config/frogHandoffTuning.js";
import { buildEditorialFrogHop } from "./scripts/buildEditorialFrogHop.js";
import { discoverEditorialFrog } from "./scripts/discoverEditorialFrog.js";
import {
  calculateBoundedHopDistance,
  getCatchUpHop,
  getFrogScreenX,
  getMaximumWorldX,
  initEditorialFrogController,
  validateDirectionalCatchUp
} from "./scripts/editorialFrogController.js";
import { initEditorialFrog } from "./scripts/editorialFrog.js";

test("production reuses one unchanged companion inside the translated track", async () => {
  const html = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
  const track = html.match(/<div class="editorial-scroll__track"[\s\S]*?<\/div>\s*<\/section>/)?.[0] || "";
  assert.equal((html.match(/data-editorial-frog(?:\s|>)/g) || []).length, 1);
  assert.match(track, /data-editorial-frog/);
  assert.match(track, /src="\.\/assets\/images\/frog_standing_real\.avif"/);
});

test("discovery reuses existing nodes without creation or cloning", () => {
  const fixture = createFrogFixture();
  const frog = discoverEditorialFrog({ track: fixture.track });
  assert.equal(frog.valid, true);
  assert.equal(frog.position, fixture.position);
  assert.equal(frog.actor, fixture.actor);
  assert.equal(frog.image.src, "./assets/images/frog_standing_real.avif");
});

test("trigger, ideal, and maximum hop are responsive viewport fractions", () => {
  const desktop = getCatchUpHop({
    horizontalState: horizontal({ viewportWidth: 1000, trackX: -110 }),
    frogWorldX: 160,
    frogWidth: 100,
    tuning: FROG_HANDOFF_TUNING
  });
  const resized = getCatchUpHop({
    horizontalState: horizontal({ viewportWidth: 800, trackX: -120 }),
    frogWorldX: 160,
    frogWidth: 100,
    tuning: FROG_HANDOFF_TUNING
  });
  assert.equal(desktop.leftTriggerScreenX, 50);
  assert.equal(desktop.rightTriggerScreenX, 350);
  assert.equal(desktop.idealScreenX, 200);
  assert.equal(desktop.maximumHopDistance, 150);
  assert.equal(resized.leftTriggerScreenX, 40);
  assert.equal(resized.rightTriggerScreenX, 280);
  assert.equal(resized.idealScreenX, 160);
  assert.equal(resized.maximumHopDistance, 120);
});

test("shared signed calculation supports equal bounded hops in both directions", () => {
  assert.equal(calculateBoundedHopDistance({
    currentScreenX: -100,
    idealScreenX: 200,
    maximumHopDistance: 150
  }), 150);
  assert.equal(calculateBoundedHopDistance({
    currentScreenX: 500,
    idealScreenX: 200,
    maximumHopDistance: 150
  }), -150);
  assert.equal(calculateBoundedHopDistance({
    currentScreenX: 270,
    idealScreenX: 200,
    maximumHopDistance: 150
  }), -70);
});

test("directional corridor configuration is validated without silent repair", () => {
  assert.equal(validateDirectionalCatchUp({ tuning: FROG_HANDOFF_TUNING }).valid, true);
  const invalid = cloneTuning();
  invalid.frogCatchUp = {
    ...invalid.frogCatchUp,
    leftTriggerViewportX: 0.4
  };
  const controller = initEditorialFrogController({ tuning: invalid });
  assert.equal(controller.getState().state, "inactive");
  assert.match(controller.getState().error, /Invalid bidirectional/);
});

test("explicit 12%, 5%, and -10% calculations use exact or capped hops", () => {
  const at = (screenX) => getCatchUpHop({
    horizontalState: horizontal({ viewportWidth: 1000, trackX: screenX - 160 }),
    frogWorldX: 160,
    frogWidth: 100,
    tuning: FROG_HANDOFF_TUNING
  });
  assert.equal(at(120).acceptedHopDistance, 80);
  assert.equal(at(50).acceptedHopDistance, 150);
  assert.equal(at(-100).acceptedHopDistance, 150);
  assert.equal(at(180).acceptedHopDistance, 20);
});

test("first eligible update and active initialization request immediately", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -100, active: true }),
    frogWidth: 100
  });
  assert.equal(context.hops.length, 0);
  context.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -110, active: true }));
  assert.equal(context.hops.length, 1);
  assert.equal(context.controller.getState().acceptedHopDistance, 150);

  const initializedBehind = createControllerContext();
  initializedBehind.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -110, active: true }),
    frogWidth: 100
  });
  assert.equal(initializedBehind.hops.length, 1);
});

test("fully off-screen fallback requests immediately without delay", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -260, active: true }),
    frogWidth: 100
  });
  assert.equal(getFrogScreenX({ trackX: -260, frogWorldX: 160 }) + 100, 0);
  assert.equal(context.hops.length, 1);
});

test("active hop keeps a fixed world target while track updates independently", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -260, active: true }),
    frogWidth: 100
  });
  const target = context.controller.getState().acceptedTargetWorldX;
  context.hops[0].progress(0.5);
  assert.equal(context.controller.getState().renderedWorldX, 235);
  context.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -500, active: true }));
  context.hops[0].progress(0.75);
  assert.equal(context.controller.getState().acceptedTargetWorldX, target);
  assert.equal(context.controller.getState().renderedWorldX, 272.5);
  assert.equal(context.controller.getState().pendingJumpCount, 1);
  assert.equal(context.hops.length, 1);
});

test("landing immediately chains bounded hops until above the trigger", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -260, active: true }),
    frogWidth: 100
  });
  context.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -500, active: true }));

  context.hops[0].land();
  context.hops[0].complete();
  assert.equal(context.hops.length, 2);
  assert.equal(context.hops[1].fromX, 310);
  assert.equal(context.hops[1].toX, 460);

  context.hops[1].land();
  context.hops[1].complete();
  assert.equal(context.hops.length, 3);
  assert.equal(context.hops[2].toX, 610);

  context.hops[2].land();
  context.hops[2].complete();
  assert.equal(context.hops.length, 3);
  assert.equal(context.controller.getState().frogWorldX, 610);
  assert.equal(context.controller.getState().frogScreenX, 110);
  assert.equal(context.controller.getState().state, "idle");
});

test("short remaining distance lands exactly without overshooting ideal", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -110, active: true }),
    frogWidth: 100
  });
  assert.equal(context.hops[0].fromX, 160);
  assert.equal(context.hops[0].toX, 310);
  context.hops[0].land();
  context.hops[0].complete();
  assert.equal(context.hops.length, 1);
  assert.equal(context.controller.getState().frogScreenX, 200);
});

test("world boundary truncates the final hop and prevents impossible loops", () => {
  assert.equal(getMaximumWorldX({
    trackWidth: 1000,
    frogWidth: 100,
    worldRightClearancePx: 24
  }), 876);
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({
      viewportWidth: 1000,
      trackX: -830,
      trackWidth: 1000,
      active: true
    }),
    frogWidth: 100
  });
  assert.equal(context.controller.getState().acceptedTargetWorldX, 310);

  const atEnd = createControllerContext({ initialWorldX: 875 });
  atEnd.controller.refresh({
    nextHorizontalState: horizontal({
      viewportWidth: 1000,
      trackX: -900,
      trackWidth: 1000,
      active: true
    }),
    frogWidth: 100
  });
  assert.equal(atEnd.hops.length, 0);
  assert.equal(atEnd.controller.getState().frogWorldX, 876);
  assert.equal(atEnd.controller.getState().blockedDirection, -1);
});

test("entering back from below reconstructs one neutral 20-percent waiting position", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ trackX: -1000, active: false, transition: "leave-bottom" }),
    frogWidth: 100
  });
  context.controller.updateHorizontal(horizontal({
    viewportWidth: 1000,
    trackX: -1000,
    active: true,
    transition: "enter-back"
  }));
  let state = context.controller.getState();
  assert.equal(state.reentryResetCount, 1);
  assert.equal(state.frogWorldX, 1200);
  assert.equal(state.frogScreenX, 200);
  assert.equal(state.state, "idle");
  assert.equal(state.pendingJumpCount, 0);
  assert.equal(context.resetCount, 1);

  context.controller.updateHorizontal(horizontal({
    viewportWidth: 1000,
    trackX: -950,
    active: true
  }));
  state = context.controller.getState();
  assert.equal(state.frogWorldX, 1200);
  assert.equal(state.frogScreenX, 250);
  assert.equal(state.reentryResetCount, 1);
});

test("reverse movement uses the right corridor and creates negative hops", () => {
  const below = createReentryContext();
  below.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -930, active: true }));
  assert.equal(below.hops.length, 0);

  below.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -850, active: true }));
  assert.equal(below.hops.length, 1);
  assert.equal(below.controller.getState().horizontalDirection, 1);
  assert.equal(below.hops[0].direction, -1);
  assert.equal(below.hops[0].fromX, 1200);
  assert.equal(below.hops[0].toX, 1050);
  assert.equal(below.controller.getState().acceptedHopDistance, -150);
});

test("reverse positions at 28 and 22 percent stay idle", () => {
  for (const screenX of [280, 220]) {
    const context = createReentryContext();
    context.controller.updateHorizontal(horizontal({
      viewportWidth: 1000,
      trackX: screenX - 1200,
      active: true
    }));
    assert.equal(context.hops.length, 0);
  }
});

test("continued reverse scrolling chains leftward hops without a new update", () => {
  const context = createReentryContext();
  context.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -700, active: true }));
  assert.equal(context.hops[0].toX, 1050);
  context.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: -500, active: true }));

  context.hops[0].land();
  context.hops[0].complete();
  assert.equal(context.hops[1].toX, 900);
  context.hops[1].land();
  context.hops[1].complete();
  assert.equal(context.hops[2].toX, 750);
  context.hops[2].land();
  context.hops[2].complete();
  assert.equal(context.hops.length, 3);
  assert.equal(context.controller.getState().frogScreenX, 250);
  assert.equal(context.controller.getState().state, "idle");
});

test("direction change during a hop keeps its target then follows latest direction", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -260, active: true }),
    frogWidth: 100
  });
  const accepted = context.hops[0].toX;
  context.controller.updateHorizontal(horizontal({ viewportWidth: 1000, trackX: 100, active: true }));
  assert.equal(context.hops[0].toX, accepted);
  assert.equal(context.controller.getState().pendingJumpCount, 1);
  context.hops[0].land();
  context.hops[0].complete();
  assert.equal(context.hops.length, 2);
  assert.equal(context.hops[1].direction, -1);
});

test("refresh recalculates hop size and settles an active hop", () => {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 1000, trackX: -110, active: true }),
    frogWidth: 100
  });
  context.controller.prepareRefresh();
  assert.equal(context.hops[0].killCount, 1);
  assert.equal(context.controller.getState().frogWorldX, 310);
  context.controller.refresh({
    nextHorizontalState: horizontal({ viewportWidth: 800, trackX: -120, active: true }),
    frogWidth: 120
  });
  assert.equal(context.controller.getState().maximumHopDistance, 120);
  assert.equal(context.controller.getState().renderedFrogWidth, 120);
});

test("timeline remains time-based with separate world-X progress and vertical arc", () => {
  const gsap = createGsapFake();
  const values = [];
  let landed = 0;
  const timeline = buildEditorialFrogHop({
    actor: {},
    gsapInstance: gsap,
    tuning: FROG_HANDOFF_TUNING,
    onHorizontalProgress: (value) => values.push(value),
    onLanding: () => { landed += 1; },
    onComplete() {}
  });
  const horizontalStep = timeline.steps.find((step) => step.vars.horizontalProgress === 1);
  const descentStep = timeline.steps.find((step) => typeof step.vars.onComplete === "function");
  assert.equal(timeline.options.scrub, undefined);
  assert.equal(horizontalStep.vars.ease, "none");
  horizontalStep.target.horizontalProgress = 0.5;
  horizontalStep.vars.onUpdate();
  assert.deepEqual(values, [0.5]);
  descentStep.vars.onComplete();
  assert.equal(values.at(-1), 1);
  assert.equal(landed, 1);
});

test("feature reuses one actor and has no second ScrollTrigger", () => {
  const fixture = createFrogFixture();
  const gsap = createGsapFake();
  const horizontalState = createHorizontalStateFake(horizontal({ active: false }));
  const feature = initEditorialFrog({
    root: {},
    track: fixture.track,
    gsapInstance: gsap,
    horizontalState
  });
  assert.equal(horizontalState.listenerCount(), 1);
  assert.equal(fixture.track.children.length, 1);
  horizontalState.emit(horizontal({ viewportWidth: 1000, trackX: -110, active: true }));
  assert.equal(gsap.timelines.length, 1);
  feature.destroy();
  assert.equal(horizontalState.listenerCount(), 0);
});

test("production has no unlimited jump, airborne track compensation, delay, or sticky behavior", async () => {
  const files = [
    "./scripts/editorialFrog.js",
    "./scripts/editorialFrogController.js",
    "./scripts/discoverEditorialFrog.js",
    "./scripts/buildEditorialFrogHop.js",
    "./editorial-scroll.css"
  ];
  const combined = (await Promise.all(files.map((file) => {
    return readFile(new URL(file, import.meta.url), "utf8");
  }))).join("\n");
  assert.doesNotMatch(combined, /desiredScreenX|acceptedTargetScreenX|maximumJumpAdvancePx/);
  assert.doesNotMatch(combined, /position:\s*(sticky|fixed)/);
  assert.doesNotMatch(combined, /createElement|cloneNode|quickTo|setTimeout|setInterval|requestAnimationFrame|Math\.random/);
  assert.doesNotMatch(combined, /ScrollTrigger|getAll|globalTimeline|tongue/i);
  assert.doesNotMatch(combined, /addEventListener\s*\(\s*["']click/i);
  assert.doesNotMatch(await readFile(new URL("./scripts/buildEditorialFrogHop.js", import.meta.url), "utf8"), /scrub/);
});

function createControllerContext({ initialWorldX } = {}) {
  const hops = [];
  const tuning = initialWorldX === undefined
    ? FROG_HANDOFF_TUNING
    : cloneTuning({ initialWorldX });
  const context = { hops, resetCount: 0 };
  context.controller = initEditorialFrogController({
    tuning,
    renderWorld() {},
    resetHop() { context.resetCount += 1; },
    createHop(options) {
      const hop = createHopFake(options);
      hops.push(hop);
      return hop;
    }
  });
  return context;
}

function cloneTuning({ initialWorldX } = {}) {
  const tuning = {
    ...FROG_HANDOFF_TUNING,
    frogCatchUp: { ...FROG_HANDOFF_TUNING.frogCatchUp },
    frogWorld: { ...FROG_HANDOFF_TUNING.frogWorld }
  };
  if (initialWorldX !== undefined) tuning.frogWorld.initialWorldX = initialWorldX;
  return tuning;
}

function createReentryContext() {
  const context = createControllerContext();
  context.controller.refresh({
    nextHorizontalState: horizontal({ trackX: -1000, active: false }),
    frogWidth: 100
  });
  context.controller.updateHorizontal(horizontal({
    viewportWidth: 1000,
    trackX: -1000,
    active: true,
    transition: "enter-back"
  }));
  return context;
}

function horizontal(overrides = {}) {
  return {
    progress: 0,
    travelPx: 2000,
    trackX: 0,
    viewportWidth: 1200,
    trackWidth: 3200,
    active: false,
    ...overrides
  };
}

function createHopFake({ fromX, toX, direction, onHorizontalProgress, onLanding, onComplete }) {
  return {
    fromX,
    toX,
    direction,
    killCount: 0,
    kill() { this.killCount += 1; },
    progress: onHorizontalProgress,
    land: onLanding,
    complete: onComplete
  };
}

function createFrogFixture() {
  const image = createElement({ src: "./assets/images/frog_standing_real.avif", width: 100 });
  const actor = createElement({ selectors: { ".editorial-frog__image": image } });
  const position = createElement({ selectors: { ".editorial-frog__actor": actor }, width: 100 });
  const track = createElement({ selectors: { "[data-editorial-frog]": position } });
  track.children = [position];
  position.parentElement = track;
  return { track, position, actor, image };
}

function createElement({ selectors = {}, src, width = 0 } = {}) {
  return {
    src,
    offsetWidth: width,
    children: [],
    style: { setProperty() {}, removeProperty() {} },
    querySelector: (selector) => selectors[selector] || null,
    getBoundingClientRect: () => ({ width })
  };
}

function createHorizontalStateFake(initialState) {
  const listeners = new Set();
  let state = initialState;
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => listeners.delete(listener);
    },
    emit(nextState) {
      state = nextState;
      listeners.forEach((listener) => listener(state));
    },
    listenerCount: () => listeners.size
  };
}

function createGsapFake() {
  const timelines = [];
  return {
    timelines,
    setCalls: [],
    timeline(options) {
      const timeline = {
        options,
        steps: [],
        to(target, vars, position) {
          this.steps.push({ target, vars, position });
          return this;
        }
      };
      timelines.push(timeline);
      return timeline;
    },
    set(...args) { this.setCalls.push(args); }
  };
}
