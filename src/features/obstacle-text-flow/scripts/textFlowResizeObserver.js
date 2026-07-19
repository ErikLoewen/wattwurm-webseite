import {
  getTextFlowContainerItemId,
  getTextFlowObstacleItemId
} from "./textFlowSpatialIds.js";

export function initTextFlowResizeObserver({
  window,
  onResize
} = {}) {
  const ResizeObserver = window?.ResizeObserver;

  if (typeof ResizeObserver !== "function") {
    return createNoopResizeObserver();
  }

  const itemIdsByElement = new Map();
  const observer = new ResizeObserver((entries = []) => {
    const itemIds = entries.map((entry) => {
      return itemIdsByElement.get(entry.target);
    }).filter(Boolean);

    if (!itemIds.length) {
      return;
    }

    onResize?.({
      itemIds,
      reason: "resize-observer"
    });
  });

  return {
    sync,
    destroy,
    getObservedCount
  };

  function sync({
    containers = [],
    obstacles = []
  } = {}) {
    const nextElements = new Map();

    containers.forEach((container) => {
      nextElements.set(container.element, getTextFlowContainerItemId(container.id));
    });
    obstacles.forEach((obstacle) => {
      nextElements.set(obstacle.element, getTextFlowObstacleItemId(obstacle.id));
    });

    Array.from(itemIdsByElement.keys()).forEach((element) => {
      if (nextElements.has(element)) {
        return;
      }

      observer.unobserve(element);
      itemIdsByElement.delete(element);
    });

    nextElements.forEach((itemId, element) => {
      if (itemIdsByElement.get(element) === itemId) {
        return;
      }

      if (itemIdsByElement.has(element)) {
        observer.unobserve(element);
      }

      itemIdsByElement.set(element, itemId);
      observer.observe(element);
    });
  }

  function destroy() {
    observer.disconnect();
    itemIdsByElement.clear();
  }

  function getObservedCount() {
    return itemIdsByElement.size;
  }
}

function createNoopResizeObserver() {
  return {
    sync() {},
    destroy() {},
    getObservedCount() {
      return 0;
    }
  };
}
