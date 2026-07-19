import assert from "node:assert/strict";
import test from "node:test";

import { initFrogDiagnostics } from "./frogDiagnostics.js";

test("diagnostics return copied lifecycle and reduced-motion snapshots", () => {
  const diagnostics = initFrogDiagnostics();
  diagnostics.add({ code: "preload-failure", detail: "frog.avif" });
  diagnostics.setLifecycle("active");
  diagnostics.setReducedMotion(true);
  const first = diagnostics.getSnapshot();
  const second = diagnostics.getSnapshot();

  assert.deepEqual(first, {
    lifecycle: "active",
    reducedMotion: true,
    entries: [{ code: "preload-failure", detail: "frog.avif" }]
  });
  assert.notEqual(first, second);
  assert.notEqual(first.entries, second.entries);
  assert.equal(Object.isFrozen(first.entries), true);
});

test("nested diagnostic details are copied and frozen", () => {
  const diagnostics = initFrogDiagnostics();
  const detail = { errors: ["missing"] };
  diagnostics.add({ code: "invalid-manifest", detail });
  detail.errors.push("late mutation");
  const snapshot = diagnostics.getSnapshot();

  assert.deepEqual(snapshot.entries[0].detail, { errors: ["missing"] });
  assert.equal(Object.isFrozen(snapshot.entries[0].detail), true);
  assert.equal(Object.isFrozen(snapshot.entries[0].detail.errors), true);
});
