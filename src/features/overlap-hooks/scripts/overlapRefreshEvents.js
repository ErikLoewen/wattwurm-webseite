import {
  OVERLAP_HOOK_ATTRIBUTE,
  OVERLAP_SOURCE_ATTRIBUTE,
  OVERLAP_TARGET_ATTRIBUTE
} from "./overlapDomDiscovery.js";

const REFRESH_ATTRIBUTES = [
  OVERLAP_SOURCE_ATTRIBUTE,
  OVERLAP_TARGET_ATTRIBUTE,
  OVERLAP_HOOK_ATTRIBUTE
];

export function setupOverlapWindowEvents({
  window,
  scheduleAll
}) {
  if (!window || typeof window.addEventListener !== "function") {
    return function cleanupWindowEvents() {};
  }

  const options = {
    passive: true
  };

  window.addEventListener("resize", scheduleAll, options);

  return function cleanupWindowEvents() {
    window.removeEventListener?.("resize", scheduleAll, options);
  };
}

export function setupOverlapMutationObserver({
  root,
  window,
  document,
  requestRefresh
}) {
  const MutationObserverCtor = getMutationObserverCtor({
    window,
    document
  });

  if (!root || !MutationObserverCtor) {
    return null;
  }

  const observer = new MutationObserverCtor(() => {
    requestRefresh();
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: REFRESH_ATTRIBUTES
  });

  return observer;
}

function getMutationObserverCtor({
  window,
  document
}) {
  return window?.MutationObserver || document?.defaultView?.MutationObserver || null;
}
