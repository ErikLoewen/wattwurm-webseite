import {
  renderOverlapHookDetails
} from "./debugOverlapHooksDetailsView.js";

export function createDebugDetailsView({
  summaryFields,
  textFields
} = {}) {
  return {
    render
  };

  function render({
    spatialMetrics = {},
    spatialDebugSnapshot = null,
    overlapDebugSnapshot = null,
    textFlowDebugSnapshot = null
  } = {}) {
    const items = Array.isArray(spatialDebugSnapshot?.items)
      ? spatialDebugSnapshot.items
      : [];
    const roleCounts = buildRoleCounts(items);

    setField(summaryFields?.itemCount, formatCount(items.length));
    setField(summaryFields?.enabledItemCount, formatCount(countEnabledItems(items)));
    setField(summaryFields?.disabledItemCount, formatCount(countDisabledItems(items)));

    setField(textFields?.roleCounts, formatRoleCounts(roleCounts));
    setField(textFields?.lastDirtyIds, formatIdList(spatialMetrics.lastDirtyItemIds));
    setField(textFields?.lastDirtyRoles, formatIdList(spatialDebugSnapshot?.lastDirtyRoles));
    setField(textFields?.lastInvalidRectIds, formatIdList(spatialDebugSnapshot?.lastInvalidRectIds));
    setField(textFields?.overlapPairs, formatOverlapPairs(spatialDebugSnapshot?.overlapPairs));
    setField(textFields?.relationEvents, formatRelationEvents(spatialDebugSnapshot?.lastRelationEvents));
    renderOverlapHookDetails({
      textFields,
      overlapDebugSnapshot
    });
    setField(textFields?.textFlowDiagnostics, formatTextFlowDiagnostics(textFlowDebugSnapshot));
  }
}

function countEnabledItems(items) {
  return items.filter((item) => {
    return item.enabled;
  }).length;
}

function countDisabledItems(items) {
  return items.filter((item) => {
    return !item.enabled;
  }).length;
}

function buildRoleCounts(items) {
  return items.reduce((counts, item) => {
    item.roles.forEach((role) => {
      counts.set(role, (counts.get(role) || 0) + 1);
    });

    return counts;
  }, new Map());
}

function formatRoleCounts(roleCounts) {
  if (!roleCounts.size) {
    return "none";
  }

  return Array.from(roleCounts.entries()).sort((firstEntry, secondEntry) => {
    return firstEntry[0].localeCompare(secondEntry[0]);
  }).map(([role, count]) => {
    return `${role}: ${count}`;
  }).join("\n");
}

function formatIdList(ids) {
  if (!Array.isArray(ids) || !ids.length) {
    return "none";
  }

  return ids.join("\n");
}

function formatOverlapPairs(overlapPairs) {
  if (!Array.isArray(overlapPairs) || !overlapPairs.length) {
    return "none";
  }

  return overlapPairs.map((pair) => {
    const rect = pair.overlapRect;

    if (!rect) {
      return `${pair.sourceId} -> ${pair.targetId}`;
    }

    return `${pair.sourceId} -> ${pair.targetId} @ ${rect.left},${rect.top} ${rect.width}x${rect.height}`;
  }).join("\n");
}

function formatRelationEvents(events) {
  if (!Array.isArray(events) || !events.length) {
    return "none";
  }

  return events.map((event) => {
    return `${stripRelationPrefix(event.type)} ${event.sourceId} -> ${event.targetId}`;
  }).join("\n");
}

function formatTextFlowDiagnostics(snapshot) {
  const containers = snapshot?.containers || [];

  if (!containers.length) {
    return "none";
  }

  return containers.map((container) => {
    const rect = container.containerRect;
    const size = container.localSize;

    return [
      `container: ${container.containerId}`,
      `source: ${container.sourceId}`,
      `rect: ${formatRect(rect)}`,
      `local: ${size ? `${size.width}x${size.height}` : "none"}`,
      `typography: ${container.typographySignature || "none"}`,
      `preparation revision: ${container.preparationRevision}`,
      `active obstacles: ${container.activeObstacleIds.join(", ") || "none"}`,
      `generated output: ${container.generatedOutputCount}`,
      `routing iterations: ${container.routingIterationCount}`,
      `last invalidation: ${container.lastInvalidationReason || "none"}`,
      `last render: ${container.lastRenderReason || "none"}`,
      `warnings: ${formatWarningCount(container.warnings)}`
    ].join("\n");
  }).join("\n\n");
}

function formatRect(rect) {
  if (!rect) {
    return "none";
  }

  return `${rect.left},${rect.top} ${rect.width}x${rect.height}`;
}

function formatWarningCount(warnings) {
  if (!Array.isArray(warnings) || !warnings.length) {
    return "none";
  }

  return warnings.map((warning) => {
    return warning.type || "warning";
  }).join(", ");
}

function stripRelationPrefix(type) {
  if (typeof type !== "string") {
    return "unknown";
  }

  return type.replace("relation-", "");
}

function setField(element, value) {
  if (!element) {
    return;
  }

  element.textContent = value;
}

function formatCount(value) {
  if (!Number.isFinite(value) || value < 0) {
    return "0";
  }

  return String(Math.round(value));
}
