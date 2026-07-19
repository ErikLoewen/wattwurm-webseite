const EDITABLE_ITEM_PREFIX = "editable:";
const MAX_LABEL_TEXT_LENGTH = 24;
const DEBUG_DATA_KEYS = [
  "debugEditable",
  "debugId",
  "debugKind",
  "debugRole",
  "debugState",
  "debugLabel",
  "debugDirty",
  "debugSelected",
  "debugHovered"
];

export function createDebugEditableHighlights({
  documentNode = globalThis.document,
  windowNode = globalThis.window
} = {}) {
  const layerElement = createLayerElement(documentNode);
  const cleanup = bindPointerTracking({
    windowNode,
    onHoverTargetChange(nextTarget) {
      hoveredTarget = nextTarget;
    }
  });

  let enabled = false;
  let hoveredTarget = null;
  let trackedElements = new Set();

  return {
    enable,
    disable,
    update,
    destroy,
    getLayerElement() {
      return layerElement;
    }
  };

  function enable() {
    if (enabled) {
      return false;
    }

    enabled = true;
    setDebugMode(true);
    layerElement.hidden = false;
    return true;
  }

  function disable() {
    if (!enabled) {
      return false;
    }

    enabled = false;
    hoveredTarget = null;
    clearTrackedElements();
    clearLayerChildren(layerElement);
    layerElement.hidden = true;
    setDebugMode(false);
    return true;
  }

  function update({
    spatialDebugSnapshot = null,
    spatialMetrics = null
  } = {}) {
    if (!enabled) {
      return [];
    }

    setDebugMode(true);
    layerElement.hidden = false;

    const itemsById = indexEditableItems(spatialDebugSnapshot?.items);
    const dirtyItemIds = new Set(spatialMetrics?.lastDirtyItemIds || []);
    const editableElements = findEditableElements(documentNode?.body);
    const nextTrackedElements = new Set();

    clearLayerChildren(layerElement);

    editableElements.forEach((element, index) => {
      const debugData = buildDebugData({
        element,
        index,
        itemsById,
        dirtyItemIds,
        hoveredTarget
      });

      if (!debugData) {
        return;
      }

      applyDebugData(element, debugData);
      const highlightBox = createHighlightBox(documentNode, debugData);

      if (highlightBox) {
        layerElement.append(highlightBox);
      }
      nextTrackedElements.add(element);
    });

    trackedElements.forEach((element) => {
      if (!nextTrackedElements.has(element)) {
        clearDebugData(element);
      }
    });

    trackedElements = nextTrackedElements;

    return editableElements;
  }

  function destroy() {
    cleanup();
    disable();
    trackedElements.clear();
    layerElement.remove();
  }

  function setDebugMode(isEnabled) {
    const rootElement = documentNode?.documentElement;

    if (!rootElement?.dataset) {
      return;
    }

    if (isEnabled) {
      rootElement.dataset.debugOverlay = "true";
      return;
    }

    delete rootElement.dataset.debugOverlay;
  }

  function clearTrackedElements() {
    trackedElements.forEach((element) => {
      clearDebugData(element);
    });

    trackedElements = new Set();
  }
}

function createLayerElement(documentNode) {
  const layerElement = documentNode?.createElement?.("div");

  if (!layerElement) {
    return {
      append() {},
      children: [],
      hidden: true,
      remove() {}
    };
  }

  layerElement.classList.add("debug-overlay-editable-layer");
  layerElement.dataset.debugEditableLayer = "true";
  layerElement.hidden = true;
  documentNode.body?.append(layerElement);

  return layerElement;
}

function bindPointerTracking({
  windowNode,
  onHoverTargetChange
}) {
  if (!windowNode?.addEventListener) {
    return function cleanup() {};
  }

  function handlePointerMove(event) {
    onHoverTargetChange(findEditableElementNode(event?.target));
  }

  function clearHoverTarget() {
    onHoverTargetChange(null);
  }

  windowNode.addEventListener("pointermove", handlePointerMove);
  windowNode.addEventListener("pointerleave", clearHoverTarget);
  windowNode.addEventListener("blur", clearHoverTarget);

  return function cleanup() {
    windowNode.removeEventListener("pointermove", handlePointerMove);
    windowNode.removeEventListener("pointerleave", clearHoverTarget);
    windowNode.removeEventListener("blur", clearHoverTarget);
  };
}

function buildDebugData({
  element,
  index,
  itemsById,
  dirtyItemIds,
  hoveredTarget
}) {
  if (!isEditableElement(element)) {
    return null;
  }

  const itemId = getItemId(element) || `${EDITABLE_ITEM_PREFIX}${index + 1}`;
  const item = itemsById.get(itemId) || null;
  const roles = Array.isArray(item?.roles) && item.roles.length
    ? item.roles
    : ["editable-element"];
  const kind = getEditableKind(element, item);
  const rect = getRectSummary(element, item);
  const labelText = getEditableLabelText(element, item);
  const sizeText = getRectSizeText(rect);
  const selected = isSelected(element);
  const dirty = dirtyItemIds.has(itemId);
  const hovered = hoveredTarget === element;
  const state = getStateText({
    selected,
    dirty,
    hovered
  });
  const debugLabel = buildLabelText({
    itemId,
    kind,
    roles,
    labelText,
    sizeText,
    state
  });

  return {
    itemId,
    roles,
    rect,
    labelText: debugLabel,
    debugEditable: "true",
    debugId: itemId,
    debugKind: kind,
    debugRole: roles.join("/"),
    debugState: state,
    debugLabel,
    debugDirty: dirty ? "true" : null,
    debugSelected: selected ? "true" : null,
    debugHovered: hovered ? "true" : null
  };
}

function indexEditableItems(items) {
  return (Array.isArray(items) ? items : []).reduce((itemsById, item) => {
    if (!item?.id || !Array.isArray(item.roles) || !item.roles.includes("editable-element")) {
      return itemsById;
    }

    itemsById.set(item.id, item);
    return itemsById;
  }, new Map());
}

function findEditableElements(rootElement) {
  const rootChildren = getChildElements(rootElement);

  if (!rootChildren.length) {
    return [];
  }

  const editableElements = [];
  const stack = [...rootChildren];

  while (stack.length) {
    const element = stack.shift();

    if (!element || typeof element !== "object") {
      continue;
    }

    if (isEditableElement(element)) {
      editableElements.push(element);
    }

    const childElements = getChildElements(element);

    if (childElements.length) {
      stack.unshift(...childElements);
    }
  }

  return editableElements;
}

function getChildElements(element) {
  if (!element?.children) {
    return [];
  }

  return Array.from(element.children);
}

function findEditableElementNode(node) {
  let currentNode = node;

  while (currentNode && typeof currentNode === "object") {
    if (isEditableElement(currentNode)) {
      return currentNode;
    }

    currentNode = currentNode.parentElement || currentNode.parentNode || null;
  }

  return null;
}

function isEditableElement(element) {
  return Boolean(
    element &&
    typeof element === "object" &&
    element.dataset &&
    (
      element.dataset.editableElement === "true" ||
      element.dataset.editable === "true" ||
      element.classList?.contains?.("editable-element")
    )
  );
}

function getRectSummary(element, item) {
  if (item?.rect) {
    return item.rect;
  }

  if (typeof element?.getBoundingClientRect === "function") {
    const rect = element.getBoundingClientRect();

    if (rect && Number.isFinite(rect.left) && Number.isFinite(rect.top)) {
      return {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height
      };
    }
  }

  return null;
}

function createHighlightBox(documentNode, debugData) {
  if (!debugData?.rect) {
    return null;
  }

  const boxElement = documentNode.createElement("div");
  const labelElement = documentNode.createElement("span");

  boxElement.classList.add("debug-overlay-editable-box");
  boxElement.dataset.debugEditableBox = debugData.itemId;
  boxElement.dataset.debugRole = debugData.debugRole;
  boxElement.dataset.debugState = debugData.debugState;

  if (debugData.debugSelected) {
    boxElement.dataset.debugSelected = debugData.debugSelected;
  }

  if (debugData.debugDirty) {
    boxElement.dataset.debugDirty = debugData.debugDirty;
  }

  if (debugData.debugHovered) {
    boxElement.dataset.debugHovered = debugData.debugHovered;
  }

  applyRectStyle(boxElement, debugData.rect);

  labelElement.classList.add("debug-overlay-editable-label");
  labelElement.textContent = debugData.labelText;

  boxElement.append(labelElement);

  return boxElement;
}

function applyRectStyle(element, rect) {
  if (!rect) {
    return;
  }

  element.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
  element.hidden = false;
}

function clearLayerChildren(layerElement) {
  if (!layerElement?.children) {
    return;
  }

  while (layerElement.children.length) {
    layerElement.children[0].remove();
  }
}

function applyDebugData(element, debugData) {
  DEBUG_DATA_KEYS.forEach((key) => {
    const value = debugData[key];

    if (value == null || value === "") {
      delete element.dataset[key];
      return;
    }

    element.dataset[key] = value;
  });
}

function clearDebugData(element) {
  if (!element?.dataset) {
    return;
  }

  DEBUG_DATA_KEYS.forEach((key) => {
    delete element.dataset[key];
  });
}

function getItemId(element) {
  const localId = element?.dataset?.spatialLocalId;

  if (!localId) {
    return "";
  }

  return `${EDITABLE_ITEM_PREFIX}${localId}`;
}

function getEditableKind(element, item) {
  if (typeof element?.dataset?.editableKind === "string" && element.dataset.editableKind) {
    return element.dataset.editableKind;
  }

  if (typeof item?.meta?.kind === "string" && item.meta.kind) {
    return item.meta.kind;
  }

  if (Array.isArray(item?.roles) && item.roles.includes("xor-text")) {
    return "text";
  }

  return "editable";
}

function getEditableLabelText(element, item) {
  const labelValue = readFirstString([
    item?.meta?.label,
    item?.meta?.name,
    element?.dataset?.editableLabel,
    element?.dataset?.label,
    element?.dataset?.name,
    typeof element?.getAttribute === "function" ? element.getAttribute("aria-label") : "",
    element?.textContent
  ]);

  if (!labelValue) {
    return "";
  }

  return truncateText(labelValue, MAX_LABEL_TEXT_LENGTH);
}

function getRectSizeText(rect) {
  if (!rect) {
    return "";
  }

  return `${Math.round(rect.width)}x${Math.round(rect.height)}`;
}

function isSelected(element) {
  return Boolean(element?.classList?.contains?.("is-selected"));
}

function getStateText({
  selected,
  dirty,
  hovered
}) {
  const states = [];

  if (selected) {
    states.push("selected");
  }

  if (dirty) {
    states.push("dirty");
  }

  if (hovered) {
    states.push("hover");
  }

  if (!states.length) {
    states.push("idle");
  }

  return states.join(" ");
}

function buildLabelText({
  itemId,
  kind,
  roles,
  labelText,
  sizeText,
  state
}) {
  return [
    itemId,
    kind,
    labelText,
    sizeText,
    state,
    Array.isArray(roles) ? roles.join("/") : ""
  ].filter(Boolean).join(" | ");
}

function readFirstString(values) {
  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }

    const normalizedValue = normalizeText(value);

    if (normalizedValue) {
      return normalizedValue;
    }
  }

  return "";
}

function normalizeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function truncateText(value, maxLength) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength - 3)}...`;
}
