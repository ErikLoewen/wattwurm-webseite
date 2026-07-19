import {
  TEXT_FLOW_DISABLED_ATTRIBUTE,
  TEXT_FLOW_GENERATED_ATTRIBUTE,
  TEXT_FLOW_GROUP_ATTRIBUTE,
  TEXT_FLOW_OBSTACLE_ATTRIBUTE,
  TEXT_FLOW_ROOT_ATTRIBUTE,
  TEXT_FLOW_SAFETY_ATTRIBUTE,
  TEXT_FLOW_SOURCE_ATTRIBUTE
} from "./textFlowConstants.js";
import {
  getDomAttribute,
  hasDomAttribute
} from "./textFlowDomAttributes.js";
import {
  validateTextFlowId
} from "./textFlowIds.js";

export function discoverTextFlowDom({
  root,
  diagnostics
} = {}) {
  const containers = [];
  const obstacles = [];
  const containerIds = new Set();
  const obstacleIds = new Set();

  if (root?.isConnected === false) {
    return {
      containers,
      obstacles,
      changedItemIds: []
    };
  }

  collectElements(root, TEXT_FLOW_ROOT_ATTRIBUTE).forEach((element) => {
    const descriptor = createContainerDescriptor({
      element,
      diagnostics,
      seenIds: containerIds
    });

    if (descriptor) {
      containers.push(descriptor);
    }
  });

  collectElements(root, TEXT_FLOW_OBSTACLE_ATTRIBUTE).forEach((element) => {
    const descriptor = createObstacleDescriptor({
      element,
      diagnostics,
      seenIds: obstacleIds
    });

    if (descriptor) {
      obstacles.push(descriptor);
    }
  });
  validateDeclarationRelationships({
    containers,
    obstacles,
    diagnostics
  });

  return {
    containers,
    obstacles,
    changedItemIds: []
  };
}

function createContainerDescriptor({
  element,
  diagnostics,
  seenIds
}) {
  if (isGeneratedElement(element)) {
    addGeneratedDeclarationIgnored(diagnostics, "container", element);
    return null;
  }

  if (isDisabledElement(element)) {
    return null;
  }

  const idResult = validateTextFlowId(getDomAttribute(element, TEXT_FLOW_ROOT_ATTRIBUTE));

  if (!idResult.valid) {
    addInvalidDeclaration(diagnostics, "container", idResult);
    return null;
  }

  if (seenIds.has(idResult.id)) {
    addDuplicateDeclaration(diagnostics, "container", idResult.id);
    return null;
  }

  const sourceResult = findContainerSource({
    containerElement: element,
    diagnostics,
    containerId: idResult.id
  });

  if (!sourceResult) {
    return null;
  }

  seenIds.add(idResult.id);

  return {
    id: idResult.id,
    element,
    source: sourceResult,
    groupId: normalizeOptionalId(getDomAttribute(element, TEXT_FLOW_GROUP_ATTRIBUTE)),
    safetyDistance: parseSafetyDistance({
      value: getDomAttribute(element, TEXT_FLOW_SAFETY_ATTRIBUTE),
      diagnostics,
      kind: "container",
      id: idResult.id
    })
  };
}

function createObstacleDescriptor({
  element,
  diagnostics,
  seenIds
}) {
  if (isGeneratedElement(element)) {
    addGeneratedDeclarationIgnored(diagnostics, "obstacle", element);
    return null;
  }

  if (isDisabledElement(element)) {
    return null;
  }

  const idResult = validateTextFlowId(getDomAttribute(element, TEXT_FLOW_OBSTACLE_ATTRIBUTE));

  if (!idResult.valid) {
    addInvalidDeclaration(diagnostics, "obstacle", idResult);
    return null;
  }

  if (seenIds.has(idResult.id)) {
    addDuplicateDeclaration(diagnostics, "obstacle", idResult.id);
    return null;
  }

  seenIds.add(idResult.id);

  return {
    id: idResult.id,
    element,
    groupId: normalizeOptionalId(getDomAttribute(element, TEXT_FLOW_GROUP_ATTRIBUTE)),
    safetyDistance: parseSafetyDistance({
      value: getDomAttribute(element, TEXT_FLOW_SAFETY_ATTRIBUTE),
      diagnostics,
      kind: "obstacle",
      id: idResult.id
    })
  };
}

function findContainerSource({
  containerElement,
  diagnostics,
  containerId
}) {
  const sources = collectElements(containerElement, TEXT_FLOW_SOURCE_ATTRIBUTE)
    .filter((element) => {
      if (isGeneratedElement(element)) {
        addGeneratedDeclarationIgnored(diagnostics, "source", element);
        return false;
      }

      return !isGeneratedElement(element) && !isDisabledElement(element);
    });

  if (sources.length !== 1) {
    diagnostics.add({
      type: sources.length ? "multiple-sources" : "missing-source",
      containerId
    });
    return null;
  }

  const sourceElement = sources[0];
  const idResult = validateTextFlowId(getDomAttribute(sourceElement, TEXT_FLOW_SOURCE_ATTRIBUTE));

  if (!idResult.valid) {
    addInvalidDeclaration(diagnostics, "source", idResult);
    return null;
  }

  return {
    id: idResult.id,
    element: sourceElement
  };
}

function collectElements(root, attributeName) {
  if (!root || typeof root.querySelectorAll !== "function") {
    return [];
  }

  const selector = `[${attributeName}]`;
  const elements = [];

  if (hasDomAttribute(root, attributeName)) {
    elements.push(root);
  }

  return elements.concat(Array.from(root.querySelectorAll(selector)));
}

function isGeneratedElement(element) {
  if (!element) {
    return false;
  }

  if (hasDomAttribute(element, TEXT_FLOW_GENERATED_ATTRIBUTE)) {
    return true;
  }

  return Boolean(element.closest?.(`[${TEXT_FLOW_GENERATED_ATTRIBUTE}]`));
}

function isDisabledElement(element) {
  return getDomAttribute(element, TEXT_FLOW_DISABLED_ATTRIBUTE) === "true";
}

function normalizeOptionalId(value) {
  const result = validateTextFlowId(value);

  return result.valid ? result.id : "";
}

function parseSafetyDistance({
  value,
  diagnostics,
  kind,
  id
}) {
  if (String(value || "").trim() === "") {
    return 0;
  }

  const parsedValue = Number.parseFloat(value);

  if (!Number.isFinite(parsedValue)) {
    addInvalidSafetyDistance({
      diagnostics,
      kind,
      id,
      value,
      reason: "not-a-number"
    });
    return 0;
  }

  if (parsedValue < 0) {
    addInvalidSafetyDistance({
      diagnostics,
      kind,
      id,
      value,
      reason: "negative-value"
    });
    return 0;
  }

  return parsedValue;
}

function validateDeclarationRelationships({
  containers,
  obstacles,
  diagnostics
}) {
  containers.forEach((container) => {
    if (!container.groupId) {
      return;
    }

    const hasMatchingObstacleGroup = obstacles.some((obstacle) => {
      return obstacle.groupId === container.groupId;
    });

    if (!hasMatchingObstacleGroup) {
      diagnostics.add({
        type: "unknown-group-reference",
        kind: "container",
        id: container.id,
        groupId: container.groupId
      });
    }
  });

  obstacles.forEach((obstacle) => {
    const hasMatchingContainerGroup = !obstacle.groupId || containers.some((container) => {
      return container.groupId === obstacle.groupId;
    });

    if (obstacle.groupId && !hasMatchingContainerGroup) {
      diagnostics.add({
        type: "unknown-group-reference",
        kind: "obstacle",
        id: obstacle.id,
        groupId: obstacle.groupId
      });
    }

    const hasMatchingContainer = containers.some((container) => {
      return doGroupsMatch(container, obstacle);
    });

    if (!hasMatchingContainer) {
      diagnostics.add({
        type: "unmatched-obstacle",
        obstacleId: obstacle.id,
        groupId: obstacle.groupId
      });
    }
  });
}

function doGroupsMatch(container, obstacle) {
  if (!container.groupId || !obstacle.groupId) {
    return true;
  }

  return container.groupId === obstacle.groupId;
}

function addInvalidDeclaration(diagnostics, kind, idResult) {
  diagnostics.add({
    type: "invalid-declaration",
    kind,
    id: idResult.id,
    reason: idResult.reason
  });
}

function addDuplicateDeclaration(diagnostics, kind, id) {
  diagnostics.add({
    type: "duplicate-id",
    kind,
    id
  });
}

function addInvalidSafetyDistance({
  diagnostics,
  kind,
  id,
  value,
  reason
}) {
  diagnostics.add({
    type: "invalid-safety-distance",
    kind,
    id,
    value,
    reason
  });
}

function addGeneratedDeclarationIgnored(diagnostics, kind, element) {
  diagnostics.add({
    type: "generated-declaration-ignored",
    kind,
    id: (
      getDomAttribute(element, TEXT_FLOW_ROOT_ATTRIBUTE) ||
      getDomAttribute(element, TEXT_FLOW_SOURCE_ATTRIBUTE) ||
      getDomAttribute(element, TEXT_FLOW_OBSTACLE_ATTRIBUTE)
    )
  });
}
