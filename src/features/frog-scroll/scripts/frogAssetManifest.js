/* global URL */
import { FROG_SCROLL_TUNING } from "../config/frogScrollTuning.js";

const POSES = ["standing", "jumping", "falling"];
const STYLES = ["real", "sketch"];
const SHARED_ANCHOR = Object.freeze({
  name: "visible-body-bottom-center",
  xPercent: 50,
  yPercent: 100
});

const MANIFEST = deepFreeze({
  standing: {
    canvas: { width: 500, height: 500 },
    anchor: SHARED_ANCHOR,
    real: createAsset("frog_standing_real.avif"),
    sketch: createAsset("frog_standing_scetch.avif")
  },
  jumping: {
    canvas: { width: 577, height: 433 },
    anchor: SHARED_ANCHOR,
    real: createAsset("frog_jumping_real.avif"),
    sketch: createAsset("frog_jumping_scetch.avif")
  },
  falling: {
    canvas: { width: 500, height: 500 },
    anchor: SHARED_ANCHOR,
    real: createAsset("frog_falling_real.avif"),
    sketch: createAsset("frog_falling_scetch.avif")
  }
});

export function getFrogPoseAssets({ pose, tuning = FROG_SCROLL_TUNING } = {}) {
  const entry = MANIFEST[pose];

  if (!entry || !tuning?.poses?.[pose]) return null;
  return createSnapshot({
    ...entry,
    real: { ...entry.real, correction: tuning.poses[pose].real },
    sketch: { ...entry.sketch, correction: tuning.poses[pose].sketch }
  });
}

export function getFrogPoseCorrection({ pose, style, tuning = FROG_SCROLL_TUNING } = {}) {
  const correction = MANIFEST[pose]?.[style] && tuning?.poses?.[pose]?.[style];

  return correction ? createSnapshot(correction) : null;
}

export function getFrogAssetUrls() {
  return Object.freeze(POSES.flatMap((pose) => {
    return STYLES.map((style) => MANIFEST[pose][style].url);
  }));
}

export function validateFrogAssetManifest({ manifest } = {}) {
  const errors = [];

  POSES.forEach((pose) => {
    validatePose({ pose, entry: manifest?.[pose], errors });
  });

  const urls = collectUrls(manifest);

  if (urls.length === POSES.length * STYLES.length && new Set(urls).size !== urls.length) {
    errors.push("Asset URLs must be unique.");
  }

  return Object.freeze({
    valid: errors.length === 0,
    errors: Object.freeze(errors)
  });
}

function createAsset(filename) {
  return {
    url: new URL(`../../../../assets/images/${filename}`, import.meta.url).href
  };
}

function validatePose({ pose, entry, errors }) {
  if (!entry || !isPositiveNumber(entry.canvas?.width) || !isPositiveNumber(entry.canvas?.height)) {
    errors.push(`${pose} must have positive canvas dimensions.`);
  }

  if (!isFiniteNumber(entry?.anchor?.xPercent) || !isFiniteNumber(entry?.anchor?.yPercent)) {
    errors.push(`${pose} must have a valid anchor.`);
  }

  STYLES.forEach((style) => {
    const asset = entry?.[style];

    if (typeof asset?.url !== "string" || asset.url.length === 0) {
      errors.push(`${pose}.${style} must have a URL.`);
    }

    if (!isValidCorrection(asset?.correction)) {
      errors.push(`${pose}.${style} must have a valid correction.`);
    }

  });
}

function isValidCorrection(correction) {
  return (
    isFiniteNumber(correction?.xPercent) &&
    isFiniteNumber(correction?.yPercent) &&
    isPositiveNumber(correction?.scale)
  );
}

function collectUrls(manifest) {
  return POSES.flatMap((pose) => {
    return STYLES.map((style) => manifest?.[pose]?.[style]?.url);
  }).filter((url) => typeof url === "string" && url.length > 0);
}

function isPositiveNumber(value) {
  return isFiniteNumber(value) && value > 0;
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function createSnapshot(value) {
  return deepFreeze(cloneValue(value));
}

function cloneValue(value) {
  if (!value || typeof value !== "object") {
    return value;
  }

  return Object.fromEntries(Object.entries(value).map(([key, child]) => {
    return [key, cloneValue(child)];
  }));
}

function deepFreeze(value) {
  Object.values(value).forEach((child) => {
    if (child && typeof child === "object" && !Object.isFrozen(child)) {
      deepFreeze(child);
    }
  });

  return Object.freeze(value);
}
