export const OVERLAP_ID_MAX_LENGTH = 64;
export const OVERLAP_ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;

export const OVERLAP_ID_RESULTS = {
  VALID: "valid",
  MISSING: "missing",
  EMPTY: "empty",
  INVALID_SYNTAX: "invalid-syntax",
  TOO_LONG: "too-long"
};

export function validateOverlapId(value) {
  if (value === undefined || value === null) {
    return createInvalidResult(OVERLAP_ID_RESULTS.MISSING);
  }

  if (typeof value !== "string") {
    return createInvalidResult(OVERLAP_ID_RESULTS.INVALID_SYNTAX);
  }

  if (value.length === 0) {
    return createInvalidResult(OVERLAP_ID_RESULTS.EMPTY);
  }

  if (value.length > OVERLAP_ID_MAX_LENGTH) {
    return createInvalidResult(OVERLAP_ID_RESULTS.TOO_LONG);
  }

  if (!OVERLAP_ID_PATTERN.test(value)) {
    return createInvalidResult(OVERLAP_ID_RESULTS.INVALID_SYNTAX);
  }

  return {
    valid: true,
    reason: OVERLAP_ID_RESULTS.VALID,
    id: value
  };
}

function createInvalidResult(reason) {
  return {
    valid: false,
    reason,
    id: null
  };
}
