import {
  normalizeRect
} from "./rectUtils.js";

export function createRectCache({
  getItemById,
  metrics
}) {
  const rectsById = new Map();

  function refreshItems(ids = []) {
    const updates = [];

    ids.forEach((id) => {
      const item = getItemById(id);

      if (!item) {
        rectsById.delete(id);
        return;
      }

      if (!item.enabled) {
        return;
      }

      const rect = readItemRect(item, metrics);

      rectsById.set(id, rect);
      updates.push({
        id,
        rect
      });
    });

    return updates;
  }

  function getRect(id) {
    return rectsById.has(id) ? rectsById.get(id) : null;
  }

  function clearRect(id) {
    rectsById.delete(id);
  }

  function destroy() {
    rectsById.clear();
  }

  return {
    refreshItems,
    getRect,
    clearRect,
    destroy
  };
}

function readItemRect(item, metrics) {
  metrics?.recordRectRead?.();

  const rawRect = getRawRect(item);

  if (!rawRect) {
    metrics?.recordInvalidRect?.();
    return null;
  }

  const normalizedRect = normalizeRect(rawRect);

  if (!normalizedRect || normalizedRect.width <= 0 || normalizedRect.height <= 0) {
    metrics?.recordInvalidRect?.();
    return null;
  }

  return normalizedRect;
}

function getRawRect(item) {
  if (typeof item.getRect === "function") {
    return item.getRect({
      item,
      element: item.element || null
    });
  }

  if (
    item.element &&
    typeof item.element.getBoundingClientRect === "function"
  ) {
    return item.element.getBoundingClientRect();
  }

  return null;
}
