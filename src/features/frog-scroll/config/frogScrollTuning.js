const tuning = {
  actor: {
    size: {
      desktop: "clamp(160px, 28vw, 420px)",
      narrow: "clamp(140px, 38vw, 260px)",
      shortLandscape: "clamp(120px, 32vh, 240px)"
    },
    edgeClearancePx: 0
  },
  poses: {
    standing: {
      real: correction(),
      sketch: correction({ xPercent: -1.9, yPercent: -5.4, scale: 0.9 })
    },
    jumping: {
      real: correction({ flipX: true }),
      sketch: correction({ flipX: true, xPercent: 0.4 })
    },
    falling: {
      real: correction({ scale: 1.18 }),
      sketch: correction({ xPercent: 0.2, yPercent: 2.4, scale: 1.19 })
    }
  },
  routeProfiles: {
    desktop: route({ start: [0.80, 0.88], apex: [0.5, 0.8], descent: [0.31, 0.08], landing: [0.15, 1.15] }),
    narrow: route({ start: [0.68, 0.58], apex: [0.51, 0.73], descent: [0.32, 0.3], landing: [0.16, 0.76] }),
    shortLandscape: route({ start: [0.76, 0.58], apex: [0.55, 0.72], descent: [0.32, 0.24], landing: [0.11, 0.72] })
  },
  phases: {
    standingEnd: 0.04,
    anticipationEnd: 0.12,
    jumpEnd: 0.36,
    realFallEnd: 0.64,
    styleBlendEnd: 0.8,
    sketchFallEnd: 0.92,
    landingEnd: 0.97,
    finalEnd: 1
  },
  zIndexByPhase: {
    standing: 1,
    anticipation: 1,
    jump: 12,
    earlyFall: 12,
    styleTransition: 7,
    lateFall: 7,
    landing: 7,
    finalHold: 7
  },
  motion: {
    anticipation: { progress: 0.13, scaleX: 1.16, scaleY: 0.76, routeScale: 1, rotationDeg: 4 },
    takeoff: { progress: 0.16, recoveryProgress: 0.24, scaleX: 0.92, scaleY: 1.12, routeScale: 1, rotationDeg: -5 },
    apex: { progress: 0.48, scaleX: 1, scaleY: 1, routeScale: 1.15, rotationDeg: 0 },
    earlyFall: { progress: 0.64, scaleX: 1, scaleY: 1, routeScale: 1.25, rotationDeg: 0 },
    landing: { progress: 0.94, scaleX: 1.2, scaleY: 0.72, routeScale: 1.45, rotationDeg: -2 },
    settled: { progress: 0.97, scaleX: 1, scaleY: 1, routeScale: 1.5, rotationDeg: 0 }
  },
  scrollTrigger: {
    start: "top top",
    end: "bottom bottom",
    scrub: true
  }
};

export const FROG_SCROLL_TUNING = deepFreeze(tuning);

export function getFrogScrollTuningSnapshot() {
  return deepFreeze(structuredCloneValue(FROG_SCROLL_TUNING));
}

function correction({ flipX = false, flipY = false, xPercent = 0, yPercent = 0, scale = 1, rotateDeg = 0 } = {}) {
  return { flipX, flipY, xPercent, yPercent, scale, rotateDeg };
}

function route({ start, apex, descent, landing }) {
  return {
    start: { x: start[0], y: start[1] },
    apex: { x: apex[0], y: apex[1] },
    descent: { x: descent[0], yInLandingSection: descent[1] },
    landing: { x: landing[0], yInLandingSection: landing[1] }
  };
}

function structuredCloneValue(value) {
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, structuredCloneValue(child)]));
}

function deepFreeze(value) {
  Object.values(value).forEach((child) => {
    if (child && typeof child === "object" && !Object.isFrozen(child)) deepFreeze(child);
  });
  return Object.freeze(value);
}
