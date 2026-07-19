import assert from "node:assert/strict";
import test from "node:test";

import {
  clampFrogProgress,
  getFrogPhase,
  getFrogPose,
  getFrogRotation,
  getFrogRouteScale,
  getFrogSquashState,
  getFrogStyleBlend,
  getFrogStyleState,
  getFrogZIndex,
  getReducedMotionState
} from "./frogProgressMap.js";
import {
  FROG_SCROLL_TUNING,
  getFrogScrollTuningSnapshot
} from "../config/frogScrollTuning.js";

test("progress clamps finite values and resets non-finite values", () => {
  assert.equal(clampFrogProgress({ progress: -1 }), 0);
  assert.equal(clampFrogProgress({ progress: 0.4 }), 0.4);
  assert.equal(clampFrogProgress({ progress: 2 }), 1);
  assert.equal(clampFrogProgress({ progress: Number.NaN }), 0);
  assert.equal(clampFrogProgress({ progress: Infinity }), 0);
});

test("phase ranges are start-inclusive at every boundary", () => {
  const phases = FROG_SCROLL_TUNING.phases;
  const boundaries = [
    [0, "standing"],
    [phases.standingEnd, "anticipation"],
    [phases.anticipationEnd, "jumping"],
    [phases.jumpEnd, "early-fall"],
    [phases.realFallEnd, "style-transition"],
    [phases.styleBlendEnd, "sketch-fall"],
    [phases.sketchFallEnd, "landing"],
    [phases.landingEnd, "final-hold"],
    [1, "final-hold"]
  ];

  boundaries.forEach(([progress, phase]) => {
    assert.equal(getFrogPhase({ progress }), phase);
  });
});

test("pose and style change at binding boundaries", () => {
  const phases = FROG_SCROLL_TUNING.phases;
  assert.equal(getFrogPose({ progress: phases.anticipationEnd - 0.000001 }), "standing");
  assert.equal(getFrogPose({ progress: phases.anticipationEnd }), "jumping");
  assert.equal(getFrogPose({ progress: phases.jumpEnd }), "falling");
  assert.equal(getFrogPose({ progress: phases.sketchFallEnd }), "standing");
  assert.equal(getFrogStyleState({ progress: 0.639999 }), "real");
  assert.equal(getFrogStyleState({ progress: 0.64 }), "real");
  assert.equal(getFrogStyleState({ progress: 0.72 }), "blend");
  assert.equal(getFrogStyleState({ progress: 0.8 }), "sketch");
  assert.equal(getFrogStyleBlend({ progress: 0.64 }), 0);
  assert.ok(Math.abs(getFrogStyleBlend({ progress: 0.72 }) - 0.5) < 1e-12);
  assert.equal(getFrogStyleBlend({ progress: 0.8 }), 1);
});

test("motion values match anticipation, takeoff, apex, landing, and recovery", () => {
  assert.deepEqual(getFrogSquashState({ progress: 0.13 }), {
    scaleX: 1.16,
    scaleY: 0.76
  });
  assert.deepEqual(getFrogSquashState({ progress: 0.16 }), {
    scaleX: 0.92,
    scaleY: 1.12
  });
  assert.equal(getFrogRotation({ progress: 0.13 }), 4);
  assert.equal(getFrogRotation({ progress: 0.16 }), -5);
  assert.equal(getFrogRouteScale({ progress: FROG_SCROLL_TUNING.phases.jumpEnd }), FROG_SCROLL_TUNING.motion.apex.routeScale);
  assert.deepEqual(getFrogSquashState({ progress: 0.94 }), {
    scaleX: 1.2,
    scaleY: 0.72
  });
  assert.equal(getFrogRotation({ progress: 0.94 }), -2);
  assert.deepEqual(getFrogSquashState({ progress: 0.97 }), {
    scaleX: 1,
    scaleY: 1
  });
  assert.equal(getFrogRouteScale({ progress: 0.92 }), FROG_SCROLL_TUNING.motion.landing.routeScale);
  assert.equal(getFrogRotation({ progress: 0.97 }), 0);
});

test("state is deterministic in forward and reverse lookup order", () => {
  const progressValues = [0, 0.13, 0.16, 0.48, 0.72, 0.8, 0.94, 1];
  const getState = (progress) => ({
    phase: getFrogPhase({ progress }),
    pose: getFrogPose({ progress }),
    blend: getFrogStyleBlend({ progress }),
    squash: getFrogSquashState({ progress }),
    routeScale: getFrogRouteScale({ progress }),
    rotation: getFrogRotation({ progress })
  });
  const forward = new Map(progressValues.map((progress) => [progress, getState(progress)]));

  progressValues.toReversed().forEach((progress) => {
    assert.deepEqual(getState(progress), forward.get(progress));
  });
});

test("reduced motion returns only neutral start and landing states", () => {
  assert.deepEqual(getReducedMotionState({ progress: 0.8, boundaryProgress: 1 }), {
    position: "start",
    pose: "standing",
    style: "real",
    blend: 0,
    scaleX: 1,
    scaleY: 1,
    routeScale: 1,
    rotation: 0,
    zIndex: FROG_SCROLL_TUNING.zIndexByPhase.standing
  });
  assert.deepEqual(getReducedMotionState({ progress: 1, boundaryProgress: 1 }), {
    position: "landing",
    pose: "standing",
    style: "sketch",
    blend: 1,
    scaleX: 1,
    scaleY: 1,
    routeScale: 1,
    rotation: 0,
    zIndex: FROG_SCROLL_TUNING.zIndexByPhase.finalHold
  });
});

test("phase z-index is deterministic in both directions", () => {
  const phases = FROG_SCROLL_TUNING.phases;
  const values = [0, phases.standingEnd, phases.anticipationEnd, phases.jumpEnd, phases.realFallEnd, phases.styleBlendEnd, phases.sketchFallEnd, phases.landingEnd, 1];
  const forward = values.map((progress) => getFrogZIndex({ progress }));
  const reverse = values.toReversed().map((progress) => getFrogZIndex({ progress })).toReversed();
  assert.deepEqual(forward, [
    FROG_SCROLL_TUNING.zIndexByPhase.standing,
    FROG_SCROLL_TUNING.zIndexByPhase.anticipation,
    FROG_SCROLL_TUNING.zIndexByPhase.jump,
    FROG_SCROLL_TUNING.zIndexByPhase.earlyFall,
    FROG_SCROLL_TUNING.zIndexByPhase.styleTransition,
    FROG_SCROLL_TUNING.zIndexByPhase.lateFall,
    FROG_SCROLL_TUNING.zIndexByPhase.landing,
    FROG_SCROLL_TUNING.zIndexByPhase.finalHold,
    FROG_SCROLL_TUNING.zIndexByPhase.finalHold
  ]);
  assert.deepEqual(reverse, forward);
});

test("custom phase and motion values are read from tuning", () => {
  const tuning = JSON.parse(JSON.stringify(getFrogScrollTuningSnapshot()));
  tuning.phases.standingEnd = 0.07;
  tuning.motion.anticipation.progress = 0.12;
  tuning.motion.anticipation.scaleX = 1.3;
  assert.equal(getFrogPhase({ progress: 0.07, tuning }), "anticipation");
  assert.deepEqual(getFrogSquashState({ progress: 0.12, tuning }), { scaleX: 1.3, scaleY: 0.76 });
});
