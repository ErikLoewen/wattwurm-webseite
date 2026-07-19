import {
  validateOverlapId
} from "./utils/overlapIds.js";

export function createManualTargetDescriptor({
  id,
  hookId,
  element,
  meta,
  diagnostics
} = {}) {
  const targetValidation = validateManualId({
    field: "targetId",
    value: id,
    diagnostics
  });
  const hookValidation = validateManualId({
    field: "hookId",
    value: hookId ?? targetValidation.id,
    diagnostics
  });

  validateManualElement(element);

  return {
    kind: "target",
    targetId: targetValidation.id,
    hookId: hookValidation.id,
    isHitbox: true,
    element,
    origin: "manual",
    meta: cloneMeta(meta)
  };
}

function validateManualId({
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

    throw new Error(`Invalid overlap ${field}: ${validation.reason}`);
  }

  return validation;
}

function validateManualElement(element) {
  if (!element) {
    throw new TypeError("overlap-hooks target element is required.");
  }

  if (typeof element.getBoundingClientRect !== "function") {
    throw new TypeError(
      "overlap-hooks target element must provide getBoundingClientRect."
    );
  }
}

function cloneMeta(meta) {
  if (meta == null) {
    return null;
  }

  if (Array.isArray(meta)) {
    return [...meta];
  }

  if (typeof meta === "object") {
    return {
      ...meta
    };
  }

  return meta;
}
