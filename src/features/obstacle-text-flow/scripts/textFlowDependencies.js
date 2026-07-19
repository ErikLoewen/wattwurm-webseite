export function hasRequiredTextFlowDependencies({
  root,
  spatial,
  window,
  document
} = {}) {
  return Boolean(
    root &&
    typeof root.querySelectorAll === "function" &&
    spatial &&
    typeof spatial.registerItem === "function" &&
    typeof spatial.unregisterItem === "function" &&
    typeof spatial.scheduleUpdate === "function" &&
    typeof spatial.subscribe === "function" &&
    typeof spatial.getSnapshot === "function" &&
    window &&
    typeof window.requestAnimationFrame === "function" &&
    typeof window.cancelAnimationFrame === "function" &&
    document &&
    typeof document.createElement === "function"
  );
}
