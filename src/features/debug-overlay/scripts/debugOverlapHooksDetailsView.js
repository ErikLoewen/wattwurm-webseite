export function renderOverlapHookDetails({
  textFields,
  overlapDebugSnapshot
} = {}) {
  setField(
    textFields?.overlapHookPairs,
    formatOverlapHookPairs(overlapDebugSnapshot?.pairs)
  );
  setField(
    textFields?.overlapHookDiagnostics,
    formatDiagnosticSummary(overlapDebugSnapshot?.diagnostics)
  );
  setField(
    textFields?.overlapHookErrors,
    formatCallbackErrors(overlapDebugSnapshot?.recentCallbackErrors)
  );
}

function formatOverlapHookPairs(pairs) {
  if (!Array.isArray(pairs) || !pairs.length) {
    return "none";
  }

  return pairs.map((pair) => {
    return [
      `${pair.sourceId} -> ${pair.targetId}`,
      `hook:${pair.hookId}`,
      getHandledText(pair),
      `state:${pair.state}`,
      `phase:${pair.lastPhase || "unknown"}`,
      `ratio:${formatRatio(pair.overlapRatio)}`
    ].join(" ");
  }).join("\n");
}

function formatDiagnosticSummary(summary) {
  if (!summary?.count) {
    return "none";
  }

  return [
    `total: ${summary.count}`,
    `invalid-id: ${summary.invalidIdCount || 0}`,
    `duplicate-source-id: ${summary.duplicateSourceIdCount || 0}`,
    `duplicate-target-id: ${summary.duplicateTargetIdCount || 0}`,
    `unknown-hook-id: ${summary.unknownHookCount || 0}`,
    `duplicate-hook-registration: ${summary.duplicateHookRegistrationCount || 0}`,
    `callback-error: ${summary.callbackErrorCount || 0}`
  ].join("\n");
}

function formatCallbackErrors(errors) {
  if (!Array.isArray(errors) || !errors.length) {
    return "none";
  }

  return errors.map((error) => {
    return [
      error.phase || "unknown",
      error.hookId || "unknown-hook",
      `${error.sourceId || "unknown-source"} -> ${error.targetId || "unknown-target"}`,
      error.errorMessage || "unknown error"
    ].join(" ");
  }).join("\n");
}

function getHandledText(pair) {
  if (pair?.unknownHook) {
    return "unknown-hook";
  }

  return pair?.handled ? "handled" : "unhandled";
}

function formatRatio(value) {
  if (!Number.isFinite(value)) {
    return "0.00";
  }

  return value.toFixed(2);
}

function setField(element, value) {
  if (!element) {
    return;
  }

  element.textContent = value;
}
