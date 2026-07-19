const TEXT_FLOW_ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const MAX_TEXT_FLOW_ID_LENGTH = 64;

export function validateTextFlowId(id) {
  const normalizedId = String(id || "").trim();

  if (!normalizedId) {
    return {
      valid: false,
      reason: "empty-id",
      id: ""
    };
  }

  if (normalizedId.length > MAX_TEXT_FLOW_ID_LENGTH) {
    return {
      valid: false,
      reason: "id-too-long",
      id: normalizedId
    };
  }

  if (!TEXT_FLOW_ID_PATTERN.test(normalizedId)) {
    return {
      valid: false,
      reason: "invalid-id",
      id: normalizedId
    };
  }

  return {
    valid: true,
    reason: null,
    id: normalizedId
  };
}
