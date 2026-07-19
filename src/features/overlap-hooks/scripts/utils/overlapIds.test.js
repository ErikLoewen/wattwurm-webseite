import assert from "node:assert/strict";
import test from "node:test";

import {
  OVERLAP_ID_MAX_LENGTH,
  OVERLAP_ID_RESULTS,
  validateOverlapId
} from "./overlapIds.js";

test("valid overlap IDs pass validation", () => {
  assert.deepEqual(validateOverlapId("hero-text"), {
    valid: true,
    reason: OVERLAP_ID_RESULTS.VALID,
    id: "hero-text"
  });
  assert.equal(validateOverlapId("ab-c").valid, true);
  assert.equal(validateOverlapId("a1-b2-c3").valid, true);
});

test("missing overlap IDs fail validation", () => {
  assert.deepEqual(validateOverlapId(undefined), {
    valid: false,
    reason: OVERLAP_ID_RESULTS.MISSING,
    id: null
  });
  assert.equal(validateOverlapId(null).reason, OVERLAP_ID_RESULTS.MISSING);
});

test("empty overlap IDs fail validation", () => {
  assert.deepEqual(validateOverlapId(""), {
    valid: false,
    reason: OVERLAP_ID_RESULTS.EMPTY,
    id: null
  });
});

test("invalid overlap ID syntax fails validation", () => {
  [
    "Hero",
    "hero_text",
    "hero text",
    "hero-",
    "-hero",
    "hero--text",
    "a",
    "ab",
    "hero",
    "1hero",
    12
  ].forEach((value) => {
    assert.equal(validateOverlapId(value).reason, OVERLAP_ID_RESULTS.INVALID_SYNTAX);
  });
});

test("too-long overlap IDs fail validation", () => {
  const tooLongId = "a".repeat(OVERLAP_ID_MAX_LENGTH + 1);

  assert.deepEqual(validateOverlapId(tooLongId), {
    valid: false,
    reason: OVERLAP_ID_RESULTS.TOO_LONG,
    id: null
  });
});
