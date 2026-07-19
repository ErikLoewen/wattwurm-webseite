import {
  OVERLAP_DIAGNOSTIC_TYPES
} from "./overlapDiagnostics.js";

export function createOverlapDebugSnapshot({
  spatialItems,
  relations,
  registry,
  diagnostics
} = {}) {
  const itemSnapshot = spatialItems?.getDebugSnapshot?.() || {};
  const relationSnapshot = relations?.getDebugSnapshot?.() || {};
  const diagnosticSnapshot = typeof diagnostics?.getSnapshot === "function"
    ? diagnostics.getSnapshot()
    : [];

  return {
    sources: cloneList(itemSnapshot.sources),
    targets: cloneList(itemSnapshot.targets),
    pairs: cloneList(relationSnapshot.pairs),
    hookIds: getHookIds(registry),
    diagnostics: summarizeDiagnostics(diagnosticSnapshot),
    recentCallbackErrors: getRecentCallbackErrors(diagnosticSnapshot)
  };
}

function getHookIds(registry) {
  if (typeof registry?.getHookIds !== "function") {
    return [];
  }

  return [...registry.getHookIds()].sort();
}

function summarizeDiagnostics(diagnostics) {
  const counts = {
    count: 0,
    invalidIdCount: 0,
    duplicateSourceIdCount: 0,
    duplicateTargetIdCount: 0,
    unknownHookCount: 0,
    duplicateHookRegistrationCount: 0,
    callbackErrorCount: 0
  };

  (Array.isArray(diagnostics) ? diagnostics : []).forEach((diagnostic) => {
    counts.count += 1;

    if (diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.INVALID_ID) {
      counts.invalidIdCount += 1;
    } else if (diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_SOURCE_ID) {
      counts.duplicateSourceIdCount += 1;
    } else if (diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_TARGET_ID) {
      counts.duplicateTargetIdCount += 1;
    } else if (diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.UNKNOWN_HOOK_ID) {
      counts.unknownHookCount += 1;
    } else if (diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_HOOK_REGISTRATION) {
      counts.duplicateHookRegistrationCount += 1;
    } else if (diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.CALLBACK_ERROR) {
      counts.callbackErrorCount += 1;
    }
  });

  return counts;
}

function getRecentCallbackErrors(diagnostics) {
  return (Array.isArray(diagnostics) ? diagnostics : [])
    .filter((diagnostic) => {
      return diagnostic?.type === OVERLAP_DIAGNOSTIC_TYPES.CALLBACK_ERROR;
    })
    .slice(-5)
    .map((diagnostic) => {
      return removeUndefinedValues({
        hookId: diagnostic.hookId,
        phase: diagnostic.phase,
        sourceId: diagnostic.sourceId,
        targetId: diagnostic.targetId,
        errorMessage: diagnostic.errorMessage
      });
    });
}

function cloneList(values) {
  return Array.isArray(values)
    ? values.map(clonePlainObject)
    : [];
}

function clonePlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value ?? null;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, nextValue]) => {
      if (Array.isArray(nextValue)) {
        return [key, [...nextValue]];
      }

      if (nextValue && typeof nextValue === "object") {
        return [key, clonePlainObject(nextValue)];
      }

      return [key, nextValue];
    })
  );
}

function removeUndefinedValues(value) {
  return Object.fromEntries(
    Object.entries(value).filter((entry) => {
      return entry[1] !== undefined;
    })
  );
}
