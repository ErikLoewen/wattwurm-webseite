import {
  drawOverlapHookVisuals
} from "./debugOverlapHooksVisuals.js";

const VISUAL_RENDER_INTERVAL_MS = 80;
const MAX_LABEL_COUNT = 24;

export function initDebugVisualOverlay({
  layerElement,
  controlInputs,
  legendList,
  now = defaultNow,
  onToggle
} = {}) {
  const cleanup = [];

  let lastRenderAtMs = 0;
  let showRects = Boolean(controlInputs?.showRects?.checked);
  let showOverlaps = Boolean(controlInputs?.showOverlaps?.checked);
  let showOverlapHooks = Boolean(controlInputs?.showOverlapHooks?.checked);
  let showTextFlow = Boolean(controlInputs?.showTextFlow?.checked);
  let showLabels = Boolean(controlInputs?.showLabels?.checked);
  let lastTextFlowDebug = null;

  bindControl(controlInputs?.showRects, () => {
    showRects = Boolean(controlInputs.showRects.checked);
    onToggle?.();
  });
  bindControl(controlInputs?.showOverlaps, () => {
    showOverlaps = Boolean(controlInputs.showOverlaps.checked);
    onToggle?.();
  });
  bindControl(controlInputs?.showOverlapHooks, () => {
    showOverlapHooks = Boolean(controlInputs.showOverlapHooks.checked);
    onToggle?.();
  });
  bindControl(controlInputs?.showTextFlow, () => {
    showTextFlow = Boolean(controlInputs.showTextFlow.checked);
    onToggle?.();
  });
  bindControl(controlInputs?.showLabels, () => {
    showLabels = Boolean(controlInputs.showLabels.checked);
    onToggle?.();
  });

  return {
    render,
    hide,
    destroy,
    getElement() {
      return layerElement?.root || null;
    }
  };

  function render({
    overlayVisible = false,
    spatialDebugSnapshot = null,
    overlapDebugSnapshot = null,
    spatialMetrics = {},
    textFlowDebug = null,
    force = false
  } = {}) {
    updateLegend(spatialDebugSnapshot);

    if (!overlayVisible || (!showRects && !showOverlaps && !showOverlapHooks && !showTextFlow)) {
      renderTextFlowDebug({
        textFlowDebug,
        enabled: false
      });
      hide();
      return;
    }

    if (!force && now() - lastRenderAtMs < VISUAL_RENDER_INTERVAL_MS) {
      return;
    }

    lastRenderAtMs = now();
    layerElement.root.hidden = false;

    clearChildren(layerElement.itemsLayer);
    clearChildren(layerElement.overlapsLayer);
    clearChildren(layerElement.overlapHooksLayer);

    if (showRects) {
      drawItemRects({
        items: spatialDebugSnapshot?.items,
        dirtyItemIds: spatialMetrics?.lastDirtyItemIds,
        itemsLayer: layerElement.itemsLayer,
        showLabels
      });
    }

    if (showOverlaps) {
      drawOverlapRects({
        relationEvents: spatialDebugSnapshot?.lastRelationEvents,
        overlapPairs: spatialDebugSnapshot?.overlapPairs,
        overlapsLayer: layerElement.overlapsLayer
      });
    }

    if (showOverlapHooks) {
      drawOverlapHookVisuals({
        snapshot: overlapDebugSnapshot,
        layerElement: layerElement.overlapHooksLayer
      });
    }

    renderTextFlowDebug({
      textFlowDebug,
      enabled: showTextFlow,
      showLabels
    });
  }

  function hide() {
    if (!layerElement?.root) {
      return;
    }

    renderTextFlowDebug({
      enabled: false
    });
    layerElement.root.hidden = true;
    clearChildren(layerElement.itemsLayer);
    clearChildren(layerElement.overlapsLayer);
    clearChildren(layerElement.overlapHooksLayer);
  }

  function destroy() {
    cleanup.forEach((unbind) => {
      unbind();
    });

    hide();
    layerElement?.root?.remove();
  }

  function bindControl(input, listener) {
    if (!input || typeof input.addEventListener !== "function") {
      return;
    }

    input.addEventListener("change", listener);
    cleanup.push(() => {
      input.removeEventListener("change", listener);
    });
  }

  function updateLegend(spatialDebugSnapshot) {
    if (!legendList) {
      return;
    }

    clearChildren(legendList);

    const roleCounts = collectPrimaryRoleCounts(spatialDebugSnapshot?.items);
    const entries = Array.from(roleCounts.entries()).sort((firstEntry, secondEntry) => {
      return firstEntry[0].localeCompare(secondEntry[0]);
    });

    if (!entries.length) {
      const emptyItem = document.createElement("li");

      emptyItem.classList.add("debug-overlay__legend-empty");
      emptyItem.textContent = "No spatial items";
      legendList.append(emptyItem);
      return;
    }

    entries.forEach(([role, count]) => {
      const item = document.createElement("li");
      const swatch = document.createElement("span");
      const label = document.createElement("span");

      item.classList.add("debug-overlay__legend-item");
      swatch.classList.add("debug-overlay__legend-swatch");
      label.classList.add("debug-overlay__legend-label");

      swatch.style.setProperty("--debug-spatial-color", getRoleColor(role));
      label.textContent = `${role} (${count})`;

      item.append(swatch, label);
      legendList.append(item);
    });
  }

  function renderTextFlowDebug({
    textFlowDebug,
    enabled,
    showLabels: nextShowLabels = false
  }) {
    if (textFlowDebug) {
      lastTextFlowDebug = textFlowDebug;
    }

    lastTextFlowDebug?.renderDebug?.({
      enabled,
      hostElement: layerElement.root,
      showLabels: nextShowLabels
    });
  }
}

function drawItemRects({
  items,
  dirtyItemIds,
  itemsLayer,
  showLabels
}) {
  if (!Array.isArray(items)) {
    return;
  }

  const dirtyIdSet = new Set(Array.isArray(dirtyItemIds) ? dirtyItemIds : []);
  const labeledIds = pickLabeledIds(items, dirtyIdSet);

  items.forEach((item) => {
    if (!item?.rect) {
      return;
    }

    const rectElement = document.createElement("div");
    const primaryRole = getPrimaryRole(item.roles);

    rectElement.classList.add("debug-overlay-visual-rect");
    rectElement.dataset.debugRectId = item.id;
    rectElement.dataset.debugRole = primaryRole || "unknown";

    if (dirtyIdSet.has(item.id)) {
      rectElement.dataset.dirty = "true";
    }

    applyRectStyle(rectElement, item.rect);
    rectElement.style.setProperty("--debug-spatial-color", getRoleColor(primaryRole));

    if (showLabels && labeledIds.has(item.id)) {
      const label = document.createElement("span");

      label.classList.add("debug-overlay-visual-label");
      label.textContent = item.id;
      rectElement.append(label);
    }

    itemsLayer.append(rectElement);
  });
}

function drawOverlapRects({
  relationEvents,
  overlapPairs,
  overlapsLayer
}) {
  const overlaps = getOverlapSources({
    relationEvents,
    overlapPairs
  });

  overlaps.forEach((overlap) => {
    if (!overlap?.overlapRect) {
      return;
    }

    const overlapElement = document.createElement("div");
    const label = document.createElement("span");

    overlapElement.classList.add("debug-overlay-visual-overlap");
    overlapElement.dataset.debugOverlap = `${overlap.sourceId}->${overlap.targetId}`;
    applyRectStyle(overlapElement, overlap.overlapRect);

    label.classList.add("debug-overlay-visual-label");
    label.textContent = `${overlap.sourceId} -> ${overlap.targetId}`;

    overlapElement.append(label);
    overlapsLayer.append(overlapElement);
  });
}

function getOverlapSources({
  relationEvents,
  overlapPairs
}) {
  const nextPairs = Array.isArray(overlapPairs) ? overlapPairs : [];

  if (nextPairs.length) {
    return nextPairs;
  }

  return (Array.isArray(relationEvents) ? relationEvents : []).filter((event) => {
    return event?.type !== "relation-leave" && Boolean(event?.overlapRect);
  }).slice(-20);
}

function pickLabeledIds(items, dirtyIdSet) {
  const labeledIds = new Set();
  const prioritizedItems = [...items].sort((firstItem, secondItem) => {
    return Number(dirtyIdSet.has(secondItem.id)) - Number(dirtyIdSet.has(firstItem.id));
  });

  prioritizedItems.slice(0, MAX_LABEL_COUNT).forEach((item) => {
    labeledIds.add(item.id);
  });

  return labeledIds;
}

function collectPrimaryRoleCounts(items) {
  return (Array.isArray(items) ? items : []).reduce((counts, item) => {
    const role = getPrimaryRole(item?.roles);

    if (!role) {
      return counts;
    }

    counts.set(role, (counts.get(role) || 0) + 1);
    return counts;
  }, new Map());
}

function getPrimaryRole(roles) {
  if (!Array.isArray(roles) || !roles.length) {
    return "";
  }

  return roles[0];
}

function getRoleColor(role) {
  const roleText = String(role || "unknown");
  let hash = 0;

  for (let index = 0; index < roleText.length; index += 1) {
    hash = ((hash << 5) - hash) + roleText.charCodeAt(index);
  }

  return `hsl(${Math.abs(hash) % 360} 90% 65%)`;
}

function applyRectStyle(element, rect) {
  element.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
}

function clearChildren(element) {
  if (!element?.children) {
    return;
  }

  while (element.children.length) {
    element.children[0].remove();
  }
}

function defaultNow() {
  if (typeof globalThis.window?.performance?.now === "function") {
    return globalThis.window.performance.now();
  }

  return Date.now();
}
