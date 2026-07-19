import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

const PHASE_NAMES = [
  "standing",
  "anticipation",
  "jumping",
  "early-fall",
  "style-transition",
  "sketch-fall",
  "landing",
  "final-hold"
];
const Z_INDEX_KEYS = [
  "standing",
  "anticipation",
  "jump",
  "earlyFall",
  "styleTransition",
  "lateFall",
  "landing",
  "finalHold"
];

export function clampFrogProgress({ progress } = {}) {
  return Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
}

export function getFrogPhase({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  const index = getPhaseIndex(clampFrogProgress({ progress }), tuning.phases);
  return PHASE_NAMES[index];
}

export function getFrogZIndex({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  return tuning.zIndexByPhase[Z_INDEX_KEYS[getPhaseIndex(clampFrogProgress({ progress }), tuning.phases)]];
}

export function getFrogPose({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  const value = clampFrogProgress({ progress });
  if (value >= tuning.phases.sketchFallEnd) return "standing";
  if (value >= tuning.phases.jumpEnd) return "falling";
  return value >= tuning.phases.anticipationEnd ? "jumping" : "standing";
}

export function getFrogStyleState(options = {}) {
  const blend = getFrogStyleBlend(options);
  return blend === 0 ? "real" : blend === 1 ? "sketch" : "blend";
}

export function getFrogStyleBlend({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  const value = clampFrogProgress({ progress });
  const start = tuning.phases.realFallEnd;
  const end = tuning.phases.styleBlendEnd;
  if (value <= start) return 0;
  if (value >= end) return 1;
  return roundValue((value - start) / (end - start));
}

export function getFrogSquashState({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  return Object.freeze(sampleFrames({
    progress: clampFrogProgress({ progress }),
    frames: getMotionFrames(tuning).squash,
    keys: ["scaleX", "scaleY"]
  }));
}

export function getFrogRouteScale({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  return sampleValueFrames({ progress: clampFrogProgress({ progress }), frames: getMotionFrames(tuning).routeScale });
}

export function getFrogRotation({ progress, tuning = FROG_SCROLL_TUNING } = {}) {
  return sampleValueFrames({ progress: clampFrogProgress({ progress }), frames: getMotionFrames(tuning).rotation });
}

export function getReducedMotionState({ progress, boundaryProgress = 1, tuning = FROG_SCROLL_TUNING } = {}) {
  const landing = clampFrogProgress({ progress }) >= clampFrogProgress({ progress: boundaryProgress });
  return Object.freeze({
    position: landing ? "landing" : "start",
    pose: "standing",
    style: landing ? "sketch" : "real",
    blend: landing ? 1 : 0,
    scaleX: 1,
    scaleY: 1,
    routeScale: 1,
    rotation: 0,
    zIndex: landing ? tuning.zIndexByPhase.finalHold : tuning.zIndexByPhase.standing
  });
}

function getPhaseIndex(progress, phases) {
  const boundaries = [0, phases.standingEnd, phases.anticipationEnd, phases.jumpEnd, phases.realFallEnd, phases.styleBlendEnd, phases.sketchFallEnd, phases.landingEnd];
  let index = 0;
  boundaries.forEach((start, entryIndex) => { if (progress >= start) index = entryIndex; });
  return index;
}

function getMotionFrames(tuning) {
  const { phases, motion } = tuning;
  const neutral = { scaleX: motion.settled.scaleX, scaleY: motion.settled.scaleY };
  return {
    squash: [
      { progress: 0, ...neutral },
      { progress: phases.standingEnd, ...neutral },
      motion.anticipation,
      motion.takeoff,
      { progress: motion.takeoff.recoveryProgress, ...neutral },
      { progress: phases.sketchFallEnd, ...neutral },
      motion.landing,
      motion.settled,
      { progress: phases.finalEnd, ...neutral }
    ],
    routeScale: [
      { progress: 0, value: motion.takeoff.routeScale },
      { progress: phases.anticipationEnd, value: motion.takeoff.routeScale },
      { progress: phases.jumpEnd, value: motion.apex.routeScale },
      { progress: phases.realFallEnd, value: motion.earlyFall.routeScale },
      { progress: phases.sketchFallEnd, value: motion.landing.routeScale },
      { progress: motion.settled.progress, value: motion.settled.routeScale },
      { progress: phases.finalEnd, value: motion.settled.routeScale }
    ],
    rotation: [
      { progress: 0, value: motion.settled.rotationDeg },
      { progress: phases.standingEnd, value: motion.settled.rotationDeg },
      { progress: motion.anticipation.progress, value: motion.anticipation.rotationDeg },
      { progress: motion.takeoff.progress, value: motion.takeoff.rotationDeg },
      { progress: phases.jumpEnd, value: motion.apex.rotationDeg },
      { progress: phases.sketchFallEnd, value: motion.earlyFall.rotationDeg },
      { progress: motion.landing.progress, value: motion.landing.rotationDeg },
      { progress: motion.settled.progress, value: motion.settled.rotationDeg },
      { progress: phases.finalEnd, value: motion.settled.rotationDeg }
    ]
  };
}

function sampleValueFrames({ progress, frames }) {
  return sampleFrames({ progress, frames, keys: ["value"] }).value;
}

function sampleFrames({ progress, frames, keys }) {
  const nextIndex = frames.findIndex((frame) => frame.progress >= progress);
  if (nextIndex <= 0) return pickKeys(frames[0], keys);
  if (nextIndex === -1) return pickKeys(frames.at(-1), keys);
  const start = frames[nextIndex - 1];
  const end = frames[nextIndex];
  const amount = (progress - start.progress) / (end.progress - start.progress);
  return Object.fromEntries(keys.map((key) => [key, start[key] + (end[key] - start[key]) * amount]));
}

function pickKeys(frame, keys) {
  return Object.fromEntries(keys.map((key) => [key, frame[key]]));
}

function roundValue(value) {
  return Math.round(value * 1e12) / 1e12;
}
