const POSES = ["standing", "jumping", "falling"];
const STYLES = ["real", "sketch"];
const PROFILES = ["desktop", "narrow", "shortLandscape"];
const POINTS = ["start", "apex", "descent", "landing"];
const PHASES = ["standingEnd", "anticipationEnd", "jumpEnd", "realFallEnd", "styleBlendEnd", "sketchFallEnd", "landingEnd", "finalEnd"];
const Z_PHASES = ["standing", "anticipation", "jump", "earlyFall", "styleTransition", "lateFall", "landing", "finalHold"];
const MOTION_STATES = ["anticipation", "takeoff", "apex", "earlyFall", "landing", "settled"];

export function validateFrogScrollTuning({ tuning } = {}) {
  const errors = [];
  validateActor(tuning?.actor, errors);
  POSES.forEach((pose) => STYLES.forEach((style) => validateCorrection(tuning?.poses?.[pose]?.[style], `${pose}.${style}`, errors)));
  PROFILES.forEach((profile) => validateRoute(tuning?.routeProfiles?.[profile], profile, errors));
  validatePhases(tuning?.phases, errors);
  Z_PHASES.forEach((phase) => {
    if (!Number.isInteger(tuning?.zIndexByPhase?.[phase])) errors.push(`zIndexByPhase.${phase} must be an integer.`);
  });
  MOTION_STATES.forEach((name) => {
    const values = tuning?.motion?.[name];
    if (!values) errors.push(`motion.${name} is required.`);
    Object.entries(values || {}).forEach(([key, value]) => {
      if (!Number.isFinite(value)) errors.push(`motion.${name}.${key} must be finite.`);
    });
  });
  validateScrollTrigger(tuning?.scrollTrigger, errors);
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
}

function validateActor(actor, errors) {
  PROFILES.forEach((profile) => {
    if (typeof actor?.size?.[profile] !== "string" || !actor.size[profile]) errors.push(`actor.size.${profile} is required.`);
  });
  if (!Number.isFinite(actor?.edgeClearancePx) || actor.edgeClearancePx < 0) errors.push("actor.edgeClearancePx must be non-negative.");
}

function validateCorrection(value, path, errors) {
  if (typeof value?.flipX !== "boolean" || typeof value?.flipY !== "boolean") errors.push(`${path} flips must be boolean.`);
  ["xPercent", "yPercent", "rotateDeg"].forEach((key) => {
    if (!Number.isFinite(value?.[key])) errors.push(`${path}.${key} must be finite.`);
  });
  if (!Number.isFinite(value?.scale) || value.scale <= 0) errors.push(`${path}.scale must be positive.`);
}

function validateRoute(route, profile, errors) {
  POINTS.forEach((point) => {
    const value = route?.[point];
    const yKey = point === "start" || point === "apex" ? "y" : "yInLandingSection";
    if (!Number.isFinite(value?.x) || !Number.isFinite(value?.[yKey])) errors.push(`routeProfiles.${profile}.${point} must be finite.`);
  });
}

function validatePhases(phases, errors) {
  const values = PHASES.map((name) => phases?.[name]);
  if (values.some((value) => !Number.isFinite(value)) || values.some((value, index) => index > 0 && value <= values[index - 1])) {
    errors.push("Phase boundaries must be finite and strictly ascending.");
  }
  if (phases?.finalEnd !== 1) errors.push("phases.finalEnd must equal 1.");
}

function validateScrollTrigger(value, errors) {
  if (typeof value?.start !== "string" || !value.start || typeof value?.end !== "string" || !value.end) errors.push("ScrollTrigger start and end are required.");
  if (!(typeof value?.scrub === "boolean" || (Number.isFinite(value?.scrub) && value.scrub >= 0))) errors.push("ScrollTrigger scrub must be boolean or non-negative.");
}
