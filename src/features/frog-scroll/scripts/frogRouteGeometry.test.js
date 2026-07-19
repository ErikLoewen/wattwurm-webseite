import assert from "node:assert/strict";
import test from "node:test";

import {
  adjustPointForActorAnchor,
  clampFrogPointToScene,
  getFrogApexPoint,
  getFrogDescentPoint,
  getFrogLandingPoint,
  getFrogRouteGeometry,
  getFrogRouteProfile,
  getFrogStartPoint,
  interpolateFrogRoute
} from "./frogRouteGeometry.js";
import { getFrogScrollTuningSnapshot } from "../config/frogScrollTuning.js";

const DESKTOP = {
  sceneRect: { width: 1200, height: 1800 },
  heroRect: { width: 1200, height: 900 },
  landingRect: { width: 1200, height: 900 },
  actorMetrics: { width: 200, height: 200 },
  viewport: { width: 1200, height: 900 }
};

test("route profile selection covers desktop, narrow, and short landscape", () => {
  assert.equal(getFrogRouteProfile({ viewportWidth: 1200, viewportHeight: 900 }).name, "desktop");
  assert.equal(getFrogRouteProfile({ viewportWidth: 600, viewportHeight: 900 }).name, "narrow");
  assert.equal(getFrogRouteProfile({ viewportWidth: 1000, viewportHeight: 500 }).name, "shortLandscape");
});

test("desktop points use measured section dimensions", () => {
  assert.deepEqual(getFrogStartPoint(DESKTOP), { x: 960, y: 792 });
  assert.deepEqual(getFrogApexPoint(DESKTOP), { x: 600, y: 720 });
  assert.deepEqual(getFrogDescentPoint(DESKTOP), { x: 372, y: 972 });
  assert.deepEqual(getFrogLandingPoint(DESKTOP), { x: 180, y: 1935 });
});

test("narrow and short-landscape points use their binding profiles", () => {
  const narrow = {
    sceneRect: { width: 600, height: 1800 },
    heroRect: { height: 900 },
    landingRect: { height: 900 },
    actorMetrics: { width: 120, height: 120 },
    viewport: { width: 600, height: 900 }
  };
  const landscape = {
    sceneRect: { width: 1000, height: 1000 },
    heroRect: { height: 500 },
    landingRect: { height: 500 },
    actorMetrics: { width: 120, height: 120 },
    viewport: { width: 1000, height: 500 }
  };

  assertPointClose(getFrogStartPoint(narrow), { x: 408, y: 522 });
  assert.deepEqual(getFrogLandingPoint(narrow), { x: 96, y: 1584 });
  assert.deepEqual(getFrogApexPoint(landscape), { x: 550, y: 360 });
  assert.deepEqual(getFrogDescentPoint(landscape), { x: 320, y: 620 });
});

test("actor anchor adjustment converts anchor points to actor translation", () => {
  assert.deepEqual(adjustPointForActorAnchor({
    point: { x: 400, y: 700 },
    actorMetrics: { width: 200, height: 180 }
  }), { x: 300, y: 520 });
  assert.deepEqual(adjustPointForActorAnchor({
    point: { x: 400, y: 700 },
    actorMetrics: { width: 200, height: 180, anchorX: 70, anchorY: 150 }
  }), { x: 330, y: 550 });
});

test("point clamping preserves edge clearance and prevents horizontal overflow", () => {
  const actorMetrics = { width: 200, height: 150 };
  const sceneRect = { width: 500, height: 900 };

  assert.deepEqual(clampFrogPointToScene({
    point: { x: -100, y: -100 },
    sceneRect,
    actorMetrics
  }), { x: 100, y: 150 });
  assert.deepEqual(clampFrogPointToScene({
    point: { x: 900, y: 1000 },
    sceneRect,
    actorMetrics
  }), { x: 400, y: 900 });

  const translated = adjustPointForActorAnchor({
    point: { x: 400, y: 900 },
    actorMetrics
  });
  assert.equal(translated.x + actorMetrics.width, 500);
});

test("landing may move below the scene while horizontal clamping remains active", () => {
  assert.deepEqual(clampFrogPointToScene({
    point: { x: 900, y: 1200 },
    sceneRect: { width: 500, height: 900 },
    actorMetrics: { width: 200, height: 150 },
    allowBottomOverflow: true
  }), { x: 400, y: 1200 });
});

test("route interpolation holds, reaches key points, and crosses descent", () => {
  const route = getFrogRouteGeometry(DESKTOP);

  assert.deepEqual(interpolateFrogRoute({ progress: 0, route }), route.start);
  assert.deepEqual(interpolateFrogRoute({ progress: 0.12, route }), route.start);
  assert.deepEqual(interpolateFrogRoute({ progress: 0.36, route }), route.apex);
  assert.deepEqual(interpolateFrogRoute({ progress: 0.92, route }), route.landing);
  assert.deepEqual(interpolateFrogRoute({ progress: 1, route }), route.landing);

  const takeoffMiddle = interpolateFrogRoute({ progress: 0.24, route });
  assert.ok(takeoffMiddle.x < route.start.x && takeoffMiddle.x > route.apex.x);
  assert.ok(takeoffMiddle.y < route.start.y && takeoffMiddle.y > route.apex.y);

  const descentMiddle = interpolateFrogRoute({ progress: 0.7, route });
  assert.ok(descentMiddle.x < route.apex.x && descentMiddle.x > route.landing.x);
  assert.ok(descentMiddle.y > route.apex.y && descentMiddle.y < route.landing.y);
});

test("new dimensions produce new route values without retained state", () => {
  const initial = getFrogRouteGeometry(DESKTOP);
  const resized = getFrogRouteGeometry({
    ...DESKTOP,
    sceneRect: { width: 900, height: 1400 },
    heroRect: { width: 900, height: 700 },
    landingRect: { width: 900, height: 700 },
    viewport: { width: 900, height: 700 }
  });

  assert.notDeepEqual(resized, initial);
  assert.deepEqual(resized.start, { x: 720, y: 616 });
  assert.deepEqual(resized.landing, { x: 135, y: 1505 });
});

test("custom tuning changes route points", () => {
  const tuning = JSON.parse(JSON.stringify(getFrogScrollTuningSnapshot()));
  tuning.routeProfiles.desktop.start.x = 0.5;
  tuning.routeProfiles.desktop.landing.yInLandingSection = 0.5;
  assert.deepEqual(getFrogStartPoint({ ...DESKTOP, tuning }), { x: 600, y: 792 });
  assert.deepEqual(getFrogLandingPoint({ ...DESKTOP, tuning }), { x: 180, y: 1350 });
});

function assertPointClose(actual, expected) {
  assert.ok(Math.abs(actual.x - expected.x) < 1e-9);
  assert.ok(Math.abs(actual.y - expected.y) < 1e-9);
}
