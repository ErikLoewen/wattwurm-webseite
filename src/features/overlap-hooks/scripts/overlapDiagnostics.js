export const OVERLAP_DIAGNOSTIC_TYPES = {
  INVALID_ID: "invalid-id",
  DUPLICATE_SOURCE_ID: "duplicate-source-id",
  DUPLICATE_TARGET_ID: "duplicate-target-id",
  UNKNOWN_HOOK_ID: "unknown-hook-id",
  DUPLICATE_HOOK_REGISTRATION: "duplicate-hook-registration",
  CALLBACK_ERROR: "callback-error"
};

export function initOverlapDiagnostics() {
  const diagnostics = [];
  const unknownHookIds = new Set();

  return {
    addInvalidId,
    addDuplicateSourceId,
    addDuplicateTargetId,
    addUnknownHookId,
    addDuplicateHookRegistration,
    addCallbackError,
    getSnapshot,
    clear
  };

  function addInvalidId({
    field,
    value,
    reason
  } = {}) {
    addDiagnostic({
      type: OVERLAP_DIAGNOSTIC_TYPES.INVALID_ID,
      field,
      value,
      reason
    });
  }

  function addDuplicateSourceId({
    id,
    count
  } = {}) {
    addDiagnostic({
      type: OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_SOURCE_ID,
      id,
      count
    });
  }

  function addDuplicateTargetId({
    id,
    count
  } = {}) {
    addDiagnostic({
      type: OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_TARGET_ID,
      id,
      count
    });
  }

  function addUnknownHookId({
    hookId,
    sourceId,
    targetId
  } = {}) {
    if (unknownHookIds.has(hookId)) {
      return;
    }

    unknownHookIds.add(hookId);
    addDiagnostic({
      type: OVERLAP_DIAGNOSTIC_TYPES.UNKNOWN_HOOK_ID,
      hookId,
      sourceId,
      targetId
    });
  }

  function addDuplicateHookRegistration({
    hookId
  } = {}) {
    addDiagnostic({
      type: OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_HOOK_REGISTRATION,
      hookId
    });
  }

  function addCallbackError({
    hookId,
    phase,
    sourceId,
    targetId,
    error
  } = {}) {
    addDiagnostic({
      type: OVERLAP_DIAGNOSTIC_TYPES.CALLBACK_ERROR,
      hookId,
      phase,
      sourceId,
      targetId,
      errorMessage: getSafeErrorMessage(error)
    });
  }

  function getSnapshot() {
    return diagnostics.map((diagnostic) => {
      return {
        ...diagnostic
      };
    });
  }

  function clear() {
    diagnostics.length = 0;
    unknownHookIds.clear();
  }

  function addDiagnostic(diagnostic) {
    diagnostics.push(removeUndefinedValues(diagnostic));
  }
}

function removeUndefinedValues(value) {
  return Object.fromEntries(
    Object.entries(value).filter((entry) => {
      return entry[1] !== undefined;
    })
  );
}

function getSafeErrorMessage(error) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
