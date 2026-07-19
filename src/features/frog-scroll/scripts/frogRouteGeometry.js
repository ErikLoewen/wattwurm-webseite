import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

export function getFrogRouteProfile({ viewportWidth, viewportHeight, tuning = FROG_SCROLL_TUNING } = {}) {
  const width = toNonNegative(viewportWidth);
  const height = toNonNegative(viewportHeight);
  const isShortLandscape = height > 0 && width / height > 1.5 && height < 600;
  const name = isShortLandscape ? "shortLandscape" : width < 768 ? "narrow" : "desktop";

  return Object.freeze({
    name,
    ...Object.fromEntries(Object.entries(tuning.routeProfiles[name]).map(([key, point]) => {
      return [key, Object.freeze({ ...point })];
    }))
  });
}

export function getFrogStartPoint(options = {}) {
  return getSectionPoint({ ...options, pointName: "start", section: "hero" });
}

export function getFrogApexPoint(options = {}) {
  return getSectionPoint({ ...options, pointName: "apex", section: "hero" });
}

export function getFrogDescentPoint(options = {}) {
  return getSectionPoint({ ...options, pointName: "descent", section: "landing" });
}

export function getFrogLandingPoint(options = {}) {
  return getSectionPoint({ ...options, pointName: "landing", section: "landing" });
}

export function getFrogRouteGeometry(options = {}) {
  const start = getFrogStartPoint(options);
  const apex = getFrogApexPoint(options);
  const descent = getFrogDescentPoint(options);
  const landing = getFrogLandingPoint(options);

  return Object.freeze({ start, apex, descent, landing });
}

export function clampFrogPointToScene({
  point,
  sceneRect,
  actorMetrics,
  edgeClearance = FROG_SCROLL_TUNING.actor.edgeClearancePx,
  allowBottomOverflow = false
} = {}) {
  const sceneWidth = toNonNegative(sceneRect?.width);
  const sceneHeight = toNonNegative(sceneRect?.height);
  const actor = normalizeActorMetrics(actorMetrics);
  const clearance = toNonNegative(edgeClearance);
  const minX = clearance + actor.anchorX;
  const maxX = Math.max(minX, sceneWidth - clearance - (actor.width - actor.anchorX));
  const minY = clearance + actor.anchorY;
  const maxY = Math.max(minY, sceneHeight - clearance - (actor.height - actor.anchorY));

  return freezePoint({
    x: clamp(toNumber(point?.x), minX, maxX),
    y: allowBottomOverflow ? Math.max(minY, toNumber(point?.y)) : clamp(toNumber(point?.y), minY, maxY)
  });
}

export function adjustPointForActorAnchor({ point, actorMetrics } = {}) {
  const actor = normalizeActorMetrics(actorMetrics);

  return freezePoint({
    x: toNumber(point?.x) - actor.anchorX,
    y: toNumber(point?.y) - actor.anchorY
  });
}

export function interpolateFrogRoute({ progress, route, tuning = FROG_SCROLL_TUNING } = {}) {
  const safeProgress = clamp(toNumber(progress), 0, 1);
  const takeoff = tuning.phases.anticipationEnd;
  const apex = tuning.phases.jumpEnd;
  const landing = tuning.phases.sketchFallEnd;

  if (safeProgress <= takeoff) {
    return freezePoint(route?.start);
  }

  if (safeProgress <= apex) {
    if (safeProgress === apex) {
      return freezePoint(route?.apex);
    }

    const amount = (safeProgress - takeoff) / (apex - takeoff);
    const control = {
      x: (route.start.x + route.apex.x) / 2,
      y: route.start.y
    };

    return quadraticPoint(route.start, control, route.apex, amount);
  }

  if (safeProgress <= landing) {
    if (safeProgress === landing) {
      return freezePoint(route?.landing);
    }

    const amount = (safeProgress - apex) / (landing - apex);

    return cubicPoint(route.apex, route.apex, route.descent, route.landing, amount);
  }

  return freezePoint(route?.landing);
}

function getSectionPoint({
  pointName,
  section,
  sceneRect,
  heroRect,
  landingRect,
  actorMetrics,
  viewport,
  edgeClearance,
  tuning = FROG_SCROLL_TUNING
}) {
  const profile = getFrogRouteProfile({
    viewportWidth: viewport?.width,
    viewportHeight: viewport?.height,
    tuning
  });
  const ratio = profile[pointName];
  const heroHeight = toNonNegative(heroRect?.height);
  const landingHeight = toNonNegative(landingRect?.height);
  const rawPoint = {
    x: toNonNegative(sceneRect?.width) * ratio.x,
    y: section === "hero" ? heroHeight * ratio.y : heroHeight + landingHeight * ratio.yInLandingSection
  };

  return clampFrogPointToScene({
    point: rawPoint,
    sceneRect,
    actorMetrics,
    edgeClearance: edgeClearance ?? tuning.actor.edgeClearancePx,
    allowBottomOverflow: pointName === "landing"
  });
}

function normalizeActorMetrics(actorMetrics = {}) {
  const width = toNonNegative(actorMetrics.width);
  const height = toNonNegative(actorMetrics.height);

  return {
    width,
    height,
    anchorX: Number.isFinite(actorMetrics.anchorX) ? actorMetrics.anchorX : width / 2,
    anchorY: Number.isFinite(actorMetrics.anchorY) ? actorMetrics.anchorY : height
  };
}

function quadraticPoint(start, control, end, amount) {
  const inverse = 1 - amount;

  return freezePoint({
    x: inverse ** 2 * start.x + 2 * inverse * amount * control.x + amount ** 2 * end.x,
    y: inverse ** 2 * start.y + 2 * inverse * amount * control.y + amount ** 2 * end.y
  });
}

function cubicPoint(start, controlOne, controlTwo, end, amount) {
  const inverse = 1 - amount;

  return freezePoint({
    x: inverse ** 3 * start.x + 3 * inverse ** 2 * amount * controlOne.x +
      3 * inverse * amount ** 2 * controlTwo.x + amount ** 3 * end.x,
    y: inverse ** 3 * start.y + 3 * inverse ** 2 * amount * controlOne.y +
      3 * inverse * amount ** 2 * controlTwo.y + amount ** 3 * end.y
  });
}

function freezePoint(point = {}) {
  return Object.freeze({ x: toNumber(point.x), y: toNumber(point.y) });
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function toNonNegative(value) {
  return Math.max(0, toNumber(value));
}

function toNumber(value) {
  return Number.isFinite(value) ? value : 0;
}
