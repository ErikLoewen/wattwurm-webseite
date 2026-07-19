import { getXorTextElements } from "./xorTextElements.js";

const ROOT_ITEM_ID = "editor-root";
const RELEVANT_ROLES = new Set([
  "editor-root",
  "xor-text",
  "selection-ui",
  "resize-handle"
]);

export function initXorSpatial({
  spatial,
  root,
  scheduleRender
} = {}) {
  if (!hasSpatialApi(spatial) || !isSpatialElement(root)) {
    return createNoopXorSpatial();
  }

  let isFlushingGeometry = false;

  registerOrUpdateRoot();

  const unsubscribe = spatial.subscribe((event) => {
    if (isFlushingGeometry) {
      return;
    }

    if (event?.type !== "items-updated") {
      return;
    }

    if (!hasRelevantSpatialUpdate(event.items)) {
      return;
    }

    scheduleRender();
  });

  scheduleRootUpdate("xor-root-init");

  return {
    flushGeometry,
    getRootRect,
    getTextItems,
    getSelectionUi,
    scheduleRootUpdate,
    destroy
  };

  function flushGeometry() {
    const ids = getGeometryIds();

    if (!ids.length) {
      return null;
    }

    isFlushingGeometry = true;

    try {
      spatial.scheduleUpdate({
        ids,
        reason: "xor-geometry-refresh"
      });

      return spatial.flush();
    } finally {
      isFlushingGeometry = false;
    }
  }

  function getRootRect() {
    return spatial.getRect(ROOT_ITEM_ID);
  }

  function getTextItems({
    editableElements = []
  } = {}) {
    const itemIds = spatial.listItemIds({
      role: "xor-text",
      enabled: true
    });

    if (!itemIds.length) {
      return getFallbackTextItems(editableElements);
    }

    const items = itemIds
      .map((id) => {
        const snapshot = spatial.getSnapshot(id);
        const element = snapshot?.element || null;

        if (!isXorTextElement(element)) {
          return null;
        }

        return {
          id,
          element,
          rect: spatial.getRect(id)
        };
      })
      .filter(Boolean);

    if (!items.length) {
      return getFallbackTextItems(editableElements);
    }

    return items;
  }

  function getSelectionUi({
    selectionBox
  } = {}) {
    const selectionUiIds = spatial.listItemIds({
      role: "selection-ui",
      enabled: true
    });

    if (!selectionUiIds.length) {
      return getFallbackSelectionUi(selectionBox);
    }

    const handleIds = new Set(spatial.listItemIds({
      role: "resize-handle"
    }));
    const selectionBoxId = selectionUiIds.find((id) => {
      return !handleIds.has(id);
    });

    if (!selectionBoxId) {
      return getFallbackSelectionUi(selectionBox);
    }

    const snapshot = spatial.getSnapshot(selectionBoxId);
    const element = snapshot?.element || null;

    if (!isSpatialElement(element)) {
      return getFallbackSelectionUi(selectionBox);
    }

    return {
      id: selectionBoxId,
      element,
      rect: spatial.getRect(selectionBoxId)
    };
  }

  function scheduleRootUpdate(reason = "xor-root-update") {
    spatial.scheduleUpdate({
      ids: [ROOT_ITEM_ID],
      reason
    });
  }

  function destroy() {
    unsubscribe();
    spatial.unregisterItem(ROOT_ITEM_ID);
  }

  function registerOrUpdateRoot() {
    const itemDef = {
      id: ROOT_ITEM_ID,
      roles: ["editor-root"],
      element: root
    };

    if (spatial.getSnapshot(ROOT_ITEM_ID)) {
      spatial.updateItem(ROOT_ITEM_ID, itemDef);
      return;
    }

    spatial.registerItem(itemDef);
  }

  function getGeometryIds() {
    const ids = [
      ROOT_ITEM_ID,
      ...spatial.listItemIds({
        role: "xor-text"
      }),
      ...spatial.listItemIds({
        role: "selection-ui",
        enabled: true
      })
    ];

    return ids.filter((id, index, list) => {
      return typeof id === "string" && list.indexOf(id) === index;
    });
  }
}

function hasSpatialApi(spatial) {
  return Boolean(
    spatial &&
    typeof spatial.registerItem === "function" &&
    typeof spatial.unregisterItem === "function" &&
    typeof spatial.updateItem === "function" &&
    typeof spatial.listItemIds === "function" &&
    typeof spatial.getRect === "function" &&
    typeof spatial.getSnapshot === "function" &&
    typeof spatial.scheduleUpdate === "function" &&
    typeof spatial.subscribe === "function"
  );
}

function createNoopXorSpatial() {
  return {
    flushGeometry() {
      return null;
    },

    getRootRect() {
      return null;
    },

    getTextItems({
      editableElements = []
    } = {}) {
      return getFallbackTextItems(editableElements);
    },

    getSelectionUi({
      selectionBox
    } = {}) {
      return getFallbackSelectionUi(selectionBox);
    },

    scheduleRootUpdate() {},
    destroy() {}
  };
}

function getFallbackTextItems(editableElements = []) {
  return getXorTextElements({
    editableElements
  }).map((element) => {
    return {
      id: null,
      element,
      rect: null
    };
  });
}

function getFallbackSelectionUi(selectionBox) {
  const element = selectionBox?.getElement?.() || null;

  if (!isSpatialElement(element)) {
    return null;
  }

  return {
    id: null,
    element,
    rect: null
  };
}

function hasRelevantSpatialUpdate(items = []) {
  return items.some((item) => {
    return item?.roles?.some((role) => {
      return RELEVANT_ROLES.has(role);
    });
  });
}

function isSpatialElement(element) {
  return Boolean(
    element &&
    typeof element === "object" &&
    typeof element.getBoundingClientRect === "function" &&
    element.dataset
  );
}

function isXorTextElement(element) {
  return Boolean(
    isSpatialElement(element) &&
    element.dataset.xorText === "true"
  );
}
