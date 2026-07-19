import {
  validateOverlapId
} from "./utils/overlapIds.js";
import {
  getElementsByAttribute,
  hasDataAttribute,
  readDataAttribute
} from "./utils/overlapDomAttributes.js";

export const OVERLAP_SOURCE_ATTRIBUTE = "data-overlap-source";
export const OVERLAP_TARGET_ATTRIBUTE = "data-overlap-target";
export const OVERLAP_HOOK_ATTRIBUTE = "data-overlap-hook";

export function discoverOverlapDom({
  root,
  diagnostics
} = {}) {
  const sourceCandidates = getElementsByAttribute(root, OVERLAP_SOURCE_ATTRIBUTE)
    .map((element) => {
      return createSourceDescriptor({
        element,
        diagnostics
      });
    })
    .filter(Boolean);
  const targetCandidates = getElementsByAttribute(root, OVERLAP_TARGET_ATTRIBUTE)
    .map((element) => {
      return createTargetDescriptor({
        element,
        diagnostics
      });
    })
    .filter(Boolean);

  return {
    sources: removeDuplicateSources({
      descriptors: sourceCandidates,
      diagnostics
    }),
    targets: removeDuplicateTargets({
      descriptors: targetCandidates,
      diagnostics
    })
  };
}

function createSourceDescriptor({
  element,
  diagnostics
}) {
  const sourceId = readDataAttribute(element, OVERLAP_SOURCE_ATTRIBUTE);
  const validation = validateOverlapField({
    field: "sourceId",
    value: sourceId,
    diagnostics
  });

  if (!validation.valid) {
    return null;
  }

  return {
    kind: "source",
    sourceId: validation.id,
    element,
    origin: "dom"
  };
}

function createTargetDescriptor({
  element,
  diagnostics
}) {
  const targetId = readDataAttribute(element, OVERLAP_TARGET_ATTRIBUTE);
  const targetValidation = validateOverlapField({
    field: "targetId",
    value: targetId,
    diagnostics
  });

  if (!targetValidation.valid) {
    return null;
  }

  const hookId = hasDataAttribute(element, OVERLAP_HOOK_ATTRIBUTE)
    ? readDataAttribute(element, OVERLAP_HOOK_ATTRIBUTE)
    : targetValidation.id;
  const hookValidation = validateOverlapField({
    field: "hookId",
    value: hookId,
    diagnostics
  });

  if (!hookValidation.valid) {
    return null;
  }

  return {
    kind: "target",
    targetId: targetValidation.id,
    hookId: hookValidation.id,
    isHitbox: false,
    element,
    origin: "dom"
  };
}

function validateOverlapField({
  field,
  value,
  diagnostics
}) {
  const validation = validateOverlapId(value);

  if (!validation.valid) {
    diagnostics?.addInvalidId?.({
      field,
      value,
      reason: validation.reason
    });
  }

  return validation;
}

function removeDuplicateSources({
  descriptors,
  diagnostics
}) {
  return removeDuplicates({
    descriptors,
    idKey: "sourceId",
    reportDuplicate(id, count) {
      diagnostics?.addDuplicateSourceId?.({
        id,
        count
      });
    }
  });
}

function removeDuplicateTargets({
  descriptors,
  diagnostics
}) {
  return removeDuplicates({
    descriptors,
    idKey: "targetId",
    reportDuplicate(id, count) {
      diagnostics?.addDuplicateTargetId?.({
        id,
        count
      });
    }
  });
}

function removeDuplicates({
  descriptors,
  idKey,
  reportDuplicate
}) {
  const countsById = new Map();

  descriptors.forEach((descriptor) => {
    countsById.set(
      descriptor[idKey],
      (countsById.get(descriptor[idKey]) || 0) + 1
    );
  });

  countsById.forEach((count, id) => {
    if (count > 1) {
      reportDuplicate(id, count);
    }
  });

  return descriptors.filter((descriptor) => {
    return countsById.get(descriptor[idKey]) === 1;
  });
}
