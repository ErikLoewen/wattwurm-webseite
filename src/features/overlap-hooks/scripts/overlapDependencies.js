export function hasRequiredOverlapDependencies({
  spatial,
  root
}) {
  return Boolean(
    root &&
    typeof root.querySelectorAll === "function" &&
    spatial &&
    typeof spatial.registerItem === "function" &&
    typeof spatial.registerRule === "function" &&
    typeof spatial.scheduleUpdate === "function" &&
    typeof spatial.subscribe === "function" &&
    typeof spatial.getSnapshot === "function"
  );
}
