import assert from "node:assert/strict";
import test from "node:test";

import {
  createPairKey
} from "./pairKeys.js";

test("pair keys use source then target", () => {
  assert.equal(
    createPairKey("overlap-source:hero-text", "overlap-target:hero-hitbox"),
    "overlap-source:hero-text::overlap-target:hero-hitbox"
  );
});

test("pair keys are directional", () => {
  assert.notEqual(
    createPairKey("source-a", "target-b"),
    createPairKey("target-b", "source-a")
  );
});
