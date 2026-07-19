import assert from "node:assert/strict";
import test from "node:test";

import {
  FROG_SCROLL_TUNING,
  getFrogScrollTuningSnapshot
} from "./frogScrollTuning.js";
import { validateFrogScrollTuning } from "./validateFrogScrollTuning.js";

test("central tuning contains every artist-facing category and required correction", () => {
  const tuning = FROG_SCROLL_TUNING;
  ["actor", "poses", "routeProfiles", "phases", "zIndexByPhase", "motion", "scrollTrigger"].forEach((key) => assert.ok(tuning[key]));
  assert.equal(tuning.poses.jumping.real.flipX, true);
  assert.equal(tuning.poses.jumping.sketch.flipX, true);
  assert.equal(tuning.poses.falling.real.scale, 1.18);
  assert.equal(tuning.poses.falling.sketch.scale, 1.19);
  assert.equal(validateFrogScrollTuning({ tuning }).valid, true);
});

test("configuration and defensive snapshots are deeply immutable", () => {
  const first = getFrogScrollTuningSnapshot();
  const second = getFrogScrollTuningSnapshot();
  assert.notEqual(first, second);
  assert.equal(Object.isFrozen(FROG_SCROLL_TUNING.poses.jumping.real), true);
  assert.equal(Object.isFrozen(first.routeProfiles.desktop.landing), true);
  assert.throws(() => { first.phases.jumpEnd = 2; }, TypeError);
});

test("validation rejects invalid corrections and routes", () => {
  const invalidFlip = copyTuning();
  invalidFlip.poses.jumping.real.flipX = -1;
  assert.equal(validateFrogScrollTuning({ tuning: invalidFlip }).valid, false);

  const invalidScale = copyTuning();
  invalidScale.poses.falling.real.scale = 0;
  assert.equal(validateFrogScrollTuning({ tuning: invalidScale }).valid, false);

  const invalidRoute = copyTuning();
  invalidRoute.routeProfiles.narrow.landing.x = Number.NaN;
  assert.equal(validateFrogScrollTuning({ tuning: invalidRoute }).valid, false);
});

test("validation rejects phase, z-index, and ScrollTrigger errors", () => {
  const invalidPhase = copyTuning();
  invalidPhase.phases.jumpEnd = invalidPhase.phases.anticipationEnd;
  assert.equal(validateFrogScrollTuning({ tuning: invalidPhase }).valid, false);

  const invalidZIndex = copyTuning();
  invalidZIndex.zIndexByPhase.jump = 7.5;
  assert.equal(validateFrogScrollTuning({ tuning: invalidZIndex }).valid, false);

  const invalidTrigger = copyTuning();
  invalidTrigger.scrollTrigger.start = "";
  invalidTrigger.scrollTrigger.scrub = -1;
  const result = validateFrogScrollTuning({ tuning: invalidTrigger });
  assert.equal(result.valid, false);
  assert.equal(result.errors.some((error) => error.includes("ScrollTrigger")), true);
});

function copyTuning() {
  return JSON.parse(JSON.stringify(FROG_SCROLL_TUNING));
}
