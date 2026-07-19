export function getFrogLayerOpacities({ blend } = {}) {
  const safeBlend = Number.isFinite(blend) ? Math.min(1, Math.max(0, blend)) : 0;

  return Object.freeze({
    realOpacity: 1 - safeBlend,
    sketchOpacity: safeBlend
  });
}

export function applyFrogLayerOpacities({ realLayer, sketchLayer, blend } = {}) {
  if (!realLayer?.style || !sketchLayer?.style) {
    return false;
  }

  const opacities = getFrogLayerOpacities({ blend });
  realLayer.style.setProperty("opacity", "1");
  sketchLayer.style.setProperty("opacity", "1");
  return true;
}
