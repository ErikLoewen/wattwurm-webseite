import assert from "node:assert/strict";
import test from "node:test";

import {
  claimFrogScene,
  initFrogLifecycle
} from "./frogLifecycle.js";

test("root-local claim prevents duplicates and destruction releases the scene", () => {
  const scene = {};
  const firstOwner = {};
  const secondOwner = {};

  assert.equal(claimFrogScene({ scene, owner: firstOwner }), true);
  assert.equal(claimFrogScene({ scene, owner: secondOwner }), false);

  const lifecycle = initFrogLifecycle({ scene, owner: firstOwner });
  assert.equal(lifecycle.destroy(), true);
  assert.equal(lifecycle.destroy(), false);
  assert.equal(claimFrogScene({ scene, owner: secondOwner }), true);
});

test("destroy follows the binding cleanup order", () => {
  const calls = [];
  const scene = {};
  const owner = {};
  claimFrogScene({ scene, owner });
  const lifecycle = initFrogLifecycle({
    scene,
    owner,
    diagnostics: {
      setLifecycle(value) {
        calls.push(`lifecycle:${value}`);
      }
    },
    removeMediaListener() {
      calls.push("media");
    },
    destroyMotion() {
      calls.push("motion");
    },
    destroyPreloader() {
      calls.push("preload");
    },
    destroyPose() {
      calls.push("pose");
    },
    destroyActor() {
      calls.push("actor");
    },
    clearReferences() {
      calls.push("references");
    }
  });

  lifecycle.destroy();
  assert.deepEqual(calls, [
    "lifecycle:destroyed",
    "media",
    "motion",
    "preload",
    "pose",
    "actor",
    "references"
  ]);
});
