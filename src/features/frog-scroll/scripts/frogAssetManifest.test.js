import assert from "node:assert/strict";
import test from "node:test";

import {
  getFrogAssetUrls,
  getFrogPoseAssets,
  getFrogPoseCorrection,
  validateFrogAssetManifest
} from "./frogAssetManifest.js";

const EXPECTED_FILES = [
  "frog_standing_real.avif",
  "frog_standing_scetch.avif",
  "frog_jumping_real.avif",
  "frog_jumping_scetch.avif",
  "frog_falling_real.avif",
  "frog_falling_scetch.avif"
];

test("manifest maps all poses, dimensions, URLs, and corrections", () => {
  const standing = getFrogPoseAssets({ pose: "standing" });
  const jumping = getFrogPoseAssets({ pose: "jumping" });
  const falling = getFrogPoseAssets({ pose: "falling" });

  assert.deepEqual(standing.canvas, { width: 500, height: 500 });
  assert.deepEqual(jumping.canvas, { width: 577, height: 433 });
  assert.deepEqual(falling.canvas, { width: 500, height: 500 });
  assert.deepEqual(standing.anchor, {
    name: "visible-body-bottom-center",
    xPercent: 50,
    yPercent: 100
  });
  assert.deepEqual(getFrogPoseCorrection({ pose: "standing", style: "real" }), {
    flipX: false,
    flipY: false,
    xPercent: 0,
    yPercent: 0,
    scale: 1,
    rotateDeg: 0
  });
  assert.deepEqual(getFrogPoseCorrection({ pose: "standing", style: "sketch" }), {
    flipX: false,
    flipY: false,
    xPercent: -1.9,
    yPercent: -5.4,
    scale: 0.9,
    rotateDeg: 0
  });
  assert.deepEqual(getFrogPoseCorrection({ pose: "jumping", style: "sketch" }), {
    flipX: true,
    flipY: false,
    xPercent: 0.4,
    yPercent: 0,
    scale: 1,
    rotateDeg: 0
  });
  assert.deepEqual(getFrogPoseCorrection({ pose: "falling", style: "sketch" }), {
    flipX: false,
    flipY: false,
    xPercent: 0.2,
    yPercent: 2.4,
    scale: 1.19,
    rotateDeg: 0
  });

  const urls = getFrogAssetUrls();
  assert.equal(urls.length, 6);
  assert.equal(new Set(urls).size, 6);
  EXPECTED_FILES.forEach((filename) => {
    assert.equal(urls.some((url) => url.endsWith(`/assets/images/${filename}`)), true);
  });
});

test("manifest snapshots are immutable and invalid names return null", () => {
  const first = getFrogPoseAssets({ pose: "standing" });
  const second = getFrogPoseAssets({ pose: "standing" });
  const urls = getFrogAssetUrls();

  assert.notEqual(first, second);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.real.correction), true);
  assert.equal(Object.isFrozen(urls), true);
  assert.throws(() => {
    first.real.correction.scale = 2;
  }, TypeError);
  assert.equal(getFrogPoseAssets({ pose: "swimming" }), null);
  assert.equal(getFrogPoseCorrection({ pose: "standing", style: "paint" }), null);
});

test("manifest validation reports missing URLs and invalid corrections", () => {
  const validManifest = createManifestSnapshot();
  assert.deepEqual(validateFrogAssetManifest({ manifest: validManifest }), {
    valid: true,
    errors: []
  });

  const missingUrl = createManifestSnapshot();
  missingUrl.jumping.real.url = "";
  const missingResult = validateFrogAssetManifest({ manifest: missingUrl });
  assert.equal(missingResult.valid, false);
  assert.equal(missingResult.errors.some((error) => error.includes("jumping.real")), true);

  const invalidCorrection = createManifestSnapshot();
  invalidCorrection.falling.sketch.correction.scale = Number.NaN;
  const correctionResult = validateFrogAssetManifest({ manifest: invalidCorrection });
  assert.equal(correctionResult.valid, false);
  assert.equal(correctionResult.errors.some((error) => error.includes("falling.sketch")), true);
});

function createManifestSnapshot() {
  return Object.fromEntries(["standing", "jumping", "falling"].map((pose) => {
    return [pose, JSON.parse(JSON.stringify(getFrogPoseAssets({ pose })))];
  }));
}
