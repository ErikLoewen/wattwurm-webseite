export const OVERLAP_RUNTIME_HITBOX_CLASS = "overlap-hooks-runtime-hitbox";

export function applyOverlapTargetStyling(element) {
  const classList = element?.classList;

  if (!classList || typeof classList.add !== "function") {
    return function cleanupTargetStyling() {};
  }

  const hadClass = hasClass(classList, OVERLAP_RUNTIME_HITBOX_CLASS);

  if (!hadClass) {
    classList.add(OVERLAP_RUNTIME_HITBOX_CLASS);
  }

  return function cleanupTargetStyling() {
    if (!hadClass && typeof classList.remove === "function") {
      classList.remove(OVERLAP_RUNTIME_HITBOX_CLASS);
    }
  };
}

function hasClass(classList, className) {
  if (typeof classList.contains !== "function") {
    return false;
  }

  return classList.contains(className);
}
