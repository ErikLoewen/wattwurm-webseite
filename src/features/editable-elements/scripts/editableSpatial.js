import { getEditableElementRect } from "./getEditableElementRect.js";

const EDITABLE_ITEM_PREFIX = "editable:";
const EDITABLE_RENDER_ITEM_PREFIX = "editable-render:";
const SELECTION_BOX_ID = "selection-box";
const SELECTION_HANDLE_PREFIX = "selection-handle:";
const HANDLE_SELECTOR = ".resize-handle";

export function initEditableSpatial({
  spatial,
  editableElements = [],
  selectionBox,
  selectionElement
} = {}) {
  if (!hasSpatialApi(spatial)) {
    return createNoopEditableSpatial();
  }

  let nextLocalId = 1;

  const editableItemsById = new Map();
  const selectionUiIds = registerSelectionUiItems(selectionBox);
  const unsubscribeSelection = selectionElement?.subscribe?.((event) => {
    syncSelectionUiState(event?.selectedElement ?? null);
  }) || function unsubscribeSelection() {};

  syncEditableElements(editableElements);
  setSelectionUiEnabled(Boolean(selectionElement?.getSelectedElement?.()));

  return {
    syncEditableElements,
    getElementRect,
    getSelectionRect,
    scheduleElementUpdate,
    scheduleSelectionUpdate,
    destroy
  };

  function syncEditableElements(nextEditableElements = []) {
    const nextIds = new Set();

    nextEditableElements.forEach((element) => {
      if (!isSpatialElement(element)) {
        return;
      }

      const itemId = getEditableItemId(element);

      nextIds.add(itemId);
      editableItemsById.set(itemId, element);

      registerOrUpdateItem({
        id: itemId,
        roles: ["editable-element"],
        element,
        getRect() {
          return getEditableElementRect(element, {
            profile: "selection"
          });
        }
      });

      if (!isTextElement(element)) {
        return;
      }

      const renderItemId = getEditableRenderItemId(element);

      nextIds.add(renderItemId);
      editableItemsById.set(renderItemId, element);

      registerOrUpdateItem({
        id: renderItemId,
        roles: ["xor-text"],
        element,
        getRect() {
          return getEditableElementRect(element, {
            profile: "render"
          });
        }
      });
    });

    Array.from(editableItemsById.keys()).forEach((itemId) => {
      if (nextIds.has(itemId)) {
        return;
      }

      editableItemsById.delete(itemId);
      spatial.unregisterItem(itemId);
    });

    if (nextIds.size) {
      spatial.scheduleUpdate({
        ids: [...nextIds],
        reason: "editable-elements-sync"
      });
    }
  }

  function scheduleElementUpdate(element) {
    const itemId = getExistingEditableItemId(element);
    const renderItemId = getExistingEditableRenderItemId(element);
    const ids = [
      ...getDefinedIds([
        itemId,
        renderItemId
      ]),
      ...selectionUiIds
    ];

    if (!ids.length) {
      return;
    }

    spatial.scheduleUpdate({
      ids,
      reason: "editable-element-update"
    });
  }

  function getElementRect(element, options = {}) {
    const itemId = getExistingEditableItemId(element);

    if (!itemId) {
      return null;
    }

    if (options.refresh) {
      spatial.scheduleUpdate({
        ids: [itemId],
        reason: "editable-element-rect-read"
      });
      spatial.flush();
    }

    return spatial.getRect(itemId);
  }

  function getSelectionRect(element) {
    if (!isSpatialElement(element)) {
      return null;
    }

    return getEditableElementRect(element, {
      profile: "selection"
    });
  }

  function scheduleSelectionUpdate(selectedElement = null) {
    const itemId = getExistingEditableItemId(selectedElement);
    const ids = itemId ? [itemId, ...selectionUiIds] : [...selectionUiIds];

    if (!ids.length) {
      return;
    }

    spatial.scheduleUpdate({
      ids,
      reason: "selection-ui-update"
    });
  }

  function destroy() {
    unsubscribeSelection();

    selectionUiIds.forEach((itemId) => {
      spatial.unregisterItem(itemId);
    });

    Array.from(editableItemsById.keys()).forEach((itemId) => {
      spatial.unregisterItem(itemId);
    });

    editableItemsById.clear();
  }

  function syncSelectionUiState(selectedElement) {
    setSelectionUiEnabled(Boolean(selectedElement));
    scheduleSelectionUpdate(selectedElement);
  }

  function setSelectionUiEnabled(enabled) {
    selectionUiIds.forEach((itemId) => {
      spatial.updateItem(itemId, {
        enabled
      });
    });
  }

  function registerSelectionUiItems(selectionBoxApi) {
    const selectionBoxElement = selectionBoxApi?.getElement?.();

    if (!isSpatialElement(selectionBoxElement)) {
      return [];
    }

    const itemIds = [SELECTION_BOX_ID];

    registerOrUpdateItem({
      id: SELECTION_BOX_ID,
      roles: ["selection-ui"],
      element: selectionBoxElement,
      enabled: false
    });

    Array.from(selectionBoxElement.querySelectorAll(HANDLE_SELECTOR)).forEach((handle) => {
      const handleName = handle.dataset.handle;

      if (!handleName) {
        return;
      }

      const itemId = `${SELECTION_HANDLE_PREFIX}${handleName}`;

      itemIds.push(itemId);
      registerOrUpdateItem({
        id: itemId,
        roles: ["selection-ui", "resize-handle"],
        element: handle,
        enabled: false,
        meta: {
          handleName
        }
      });
    });

    return itemIds;
  }

  function registerOrUpdateItem(itemDef) {
    if (spatial.getSnapshot(itemDef.id)) {
      spatial.updateItem(itemDef.id, itemDef);
      return;
    }

    spatial.registerItem(itemDef);
  }

  function getEditableItemId(element) {
    const localId = getOrCreateLocalId(element);

    return `${EDITABLE_ITEM_PREFIX}${localId}`;
  }

  function getExistingEditableItemId(element) {
    if (!isSpatialElement(element)) {
      return null;
    }

    const localId = element.dataset.spatialLocalId;

    if (!localId) {
      return null;
    }

    return `${EDITABLE_ITEM_PREFIX}${localId}`;
  }

  function getEditableRenderItemId(element) {
    const localId = getOrCreateLocalId(element);

    return `${EDITABLE_RENDER_ITEM_PREFIX}${localId}`;
  }

  function getExistingEditableRenderItemId(element) {
    if (!isTextElement(element)) {
      return null;
    }

    const localId = element?.dataset?.spatialLocalId;

    if (!localId) {
      return null;
    }

    return `${EDITABLE_RENDER_ITEM_PREFIX}${localId}`;
  }

  function getOrCreateLocalId(element) {
    if (element.dataset.spatialLocalId) {
      return element.dataset.spatialLocalId;
    }

    const localId = String(nextLocalId);

    nextLocalId += 1;
    element.dataset.spatialLocalId = localId;

    return localId;
  }
}

function hasSpatialApi(spatial) {
  return Boolean(
    spatial &&
    typeof spatial.registerItem === "function" &&
    typeof spatial.unregisterItem === "function" &&
    typeof spatial.updateItem === "function" &&
    typeof spatial.getRect === "function" &&
    typeof spatial.getSnapshot === "function" &&
    typeof spatial.flush === "function" &&
    typeof spatial.scheduleUpdate === "function"
  );
}

function createNoopEditableSpatial() {
  return {
    syncEditableElements() {},
    getElementRect() {
      return null;
    },
    getSelectionRect() {
      return null;
    },
    scheduleElementUpdate() {},
    scheduleSelectionUpdate() {},
    destroy() {}
  };
}

function isSpatialElement(element) {
  return Boolean(element && typeof element === "object" && element.dataset);
}

function isTextElement(element) {
  return element?.dataset?.editableKind === "text";
}

function getDefinedIds(ids = []) {
  return ids.filter((id, index, list) => {
    return typeof id === "string" && list.indexOf(id) === index;
  });
}
