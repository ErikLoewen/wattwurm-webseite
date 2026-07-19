export function createDebugVisualLayerElement() {
  const root = document.createElement("div");
  const itemsLayer = document.createElement("div");
  const overlapsLayer = document.createElement("div");
  const overlapHooksLayer = document.createElement("div");

  root.classList.add("debug-overlay-visual-layer");
  root.dataset.debugOverlayVisualLayer = "true";
  root.hidden = true;

  itemsLayer.classList.add("debug-overlay-visual-items");
  overlapsLayer.classList.add("debug-overlay-visual-overlaps");
  overlapHooksLayer.classList.add("debug-overlay-visual-overlap-hooks");

  root.append(itemsLayer, overlapsLayer, overlapHooksLayer);
  document.body?.append(root);

  return {
    root,
    itemsLayer,
    overlapsLayer,
    overlapHooksLayer
  };
}
