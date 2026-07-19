export function drawOverlapHookVisuals({
  snapshot,
  layerElement
} = {}) {
  if (!layerElement) {
    return;
  }

  drawOwnedRects({
    items: snapshot?.sources,
    kind: "source",
    layerElement
  });
  drawOwnedRects({
    items: snapshot?.targets,
    kind: "target",
    layerElement
  });
  drawActivePairs({
    pairs: snapshot?.pairs,
    layerElement
  });
}

function drawOwnedRects({
  items,
  kind,
  layerElement
}) {
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (!item?.rect) {
      return;
    }

    const element = document.createElement("div");
    const label = document.createElement("span");
    const visualKind = item.isHitbox ? "hitbox" : kind;

    element.classList.add("debug-overlay-overlap-hook-rect");
    element.dataset.debugOverlapKind = visualKind;
    element.dataset.debugOverlapItemId = item.itemId;

    if (kind === "source") {
      element.dataset.debugOverlapSource = item.id;
    } else {
      element.dataset.debugOverlapTarget = item.id;
      element.dataset.debugOverlapHook = item.hookId;
    }

    label.classList.add("debug-overlay-visual-label");
    label.textContent = getItemLabel({
      item,
      kind: visualKind
    });

    applyRectStyle(element, item.rect);
    element.append(label);
    layerElement.append(element);
  });
}

function drawActivePairs({
  pairs,
  layerElement
}) {
  (Array.isArray(pairs) ? pairs : []).forEach((pair) => {
    if (!pair?.overlapRect) {
      return;
    }

    const element = document.createElement("div");
    const label = document.createElement("span");

    element.classList.add("debug-overlay-overlap-hook-pair");
    element.dataset.debugOverlapHookPair = pair.key;
    element.dataset.debugOverlapHandled = pair.handled ? "true" : "false";

    if (pair.unknownHook) {
      element.dataset.debugOverlapUnknownHook = "true";
    }

    label.classList.add("debug-overlay-visual-label");
    label.textContent = getPairLabel(pair);

    applyRectStyle(element, pair.overlapRect);
    element.append(label);
    layerElement.append(element);
  });
}

function getItemLabel({
  item,
  kind
}) {
  if (kind === "source") {
    return `source:${item.id}`;
  }

  return `${kind}:${item.id} hook:${item.hookId}`;
}

function getPairLabel(pair) {
  return [
    `${pair.sourceId} -> ${pair.targetId}`,
    `hook:${pair.hookId}`,
    pair.unknownHook ? "unknown" : "handled",
    `ratio:${formatRatio(pair.overlapRatio)}`
  ].join(" ");
}

function formatRatio(value) {
  if (!Number.isFinite(value)) {
    return "0.00";
  }

  return value.toFixed(2);
}

function applyRectStyle(element, rect) {
  element.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
}
