import assert from "node:assert/strict";
import test from "node:test";

import {
  OVERLAP_DIAGNOSTIC_TYPES,
  initOverlapDiagnostics
} from "./overlapDiagnostics.js";

test("diagnostics record required categories", () => {
  const diagnostics = initOverlapDiagnostics();

  diagnostics.addInvalidId({
    field: "sourceId",
    value: "Hero",
    reason: "invalid-syntax"
  });
  diagnostics.addDuplicateSourceId({
    id: "hero-text",
    count: 2
  });
  diagnostics.addDuplicateTargetId({
    id: "hero-hitbox",
    count: 2
  });
  diagnostics.addUnknownHookId({
    hookId: "hero-character"
  });
  diagnostics.addDuplicateHookRegistration({
    hookId: "hero-character"
  });
  diagnostics.addCallbackError({
    hookId: "hero-character",
    phase: "enter",
    error: new Error("broken")
  });

  assert.deepEqual(diagnostics.getSnapshot().map((diagnostic) => {
    return diagnostic.type;
  }), [
    OVERLAP_DIAGNOSTIC_TYPES.INVALID_ID,
    OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_SOURCE_ID,
    OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_TARGET_ID,
    OVERLAP_DIAGNOSTIC_TYPES.UNKNOWN_HOOK_ID,
    OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_HOOK_REGISTRATION,
    OVERLAP_DIAGNOSTIC_TYPES.CALLBACK_ERROR
  ]);
});

test("diagnostics snapshots are cloned", () => {
  const diagnostics = initOverlapDiagnostics();

  diagnostics.addInvalidId({
    field: "hookId",
    value: "Hero",
    reason: "invalid-syntax"
  });

  const snapshot = diagnostics.getSnapshot();

  snapshot[0].reason = "changed";
  snapshot.push({
    type: "external"
  });

  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.INVALID_ID,
      field: "hookId",
      value: "Hero",
      reason: "invalid-syntax"
    }
  ]);
});

test("duplicate unknown hook diagnostics are suppressed", () => {
  const diagnostics = initOverlapDiagnostics();

  diagnostics.addUnknownHookId({
    hookId: "hero-character",
    sourceId: "source-a"
  });
  diagnostics.addUnknownHookId({
    hookId: "hero-character",
    sourceId: "source-b"
  });

  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.UNKNOWN_HOOK_ID,
      hookId: "hero-character",
      sourceId: "source-a"
    }
  ]);
});

test("callback error diagnostics do not expose error objects", () => {
  const diagnostics = initOverlapDiagnostics();
  const error = new Error("boom");

  diagnostics.addCallbackError({
    hookId: "hero-character",
    phase: "enter",
    error
  });

  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.CALLBACK_ERROR,
      hookId: "hero-character",
      phase: "enter",
      errorMessage: "boom"
    }
  ]);
});

test("diagnostics clear removes records and unknown hook memory", () => {
  const diagnostics = initOverlapDiagnostics();

  diagnostics.addUnknownHookId({
    hookId: "hero-character"
  });
  diagnostics.clear();
  diagnostics.addUnknownHookId({
    hookId: "hero-character"
  });

  assert.equal(diagnostics.getSnapshot().length, 1);
});
