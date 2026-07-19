const FONT_TOOLBAR_ID = "font-toolbar";
const FONT_TOOLBAR_TEXT_ITEM_IDS = [
  "font-toolbar:label",
  "font-toolbar:name",
  "font-toolbar:previous",
  "font-toolbar:next"
];
const EDITABLE_ITEM_PREFIX = "editable:";

export function initFontToolbarSpatial({
  spatial,
  toolbar
} = {}) {
  if (!hasSpatialApi(spatial) || !isSpatialElement(toolbar)) {
    return createNoopFontToolbarSpatial();
  }

  let wasEnabled = !isToolbarHidden(toolbar);

  registerOrUpdateToolbarItem(wasEnabled);

  return {
    syncToolbar,
    scheduleToolbarUpdate,
    scheduleSelectedTextUpdate,
    destroy
  };

  function syncToolbar() {
    const enabled = !isToolbarHidden(toolbar);

    registerOrUpdateToolbarItem(enabled);

    if (enabled || enabled !== wasEnabled) {
      scheduleToolbarUpdate();
    }

    wasEnabled = enabled;
  }

  function scheduleToolbarUpdate() {
    spatial.scheduleUpdate({
      ids: getToolbarItemIds(),
      reason: "font-toolbar-update"
    });
  }

  function scheduleSelectedTextUpdate(selectedElement) {
    const itemId = getEditableItemId(selectedElement);

    if (!itemId) {
      return;
    }

    spatial.scheduleUpdate({
      ids: [itemId],
      reason: "font-toolbar-selected-text-update"
    });
  }

  function destroy() {
    getToolbarItemIds().forEach((id) => {
      spatial.unregisterItem(id);
    });
  }

  function registerOrUpdateToolbarItem(enabled) {
    const itemDef = {
      id: FONT_TOOLBAR_ID,
      roles: ["font-toolbar"],
      element: toolbar,
      enabled
    };

    registerOrUpdateItem(itemDef);

    getToolbarTextItemDefs(enabled).forEach((textItemDef) => {
      registerOrUpdateItem(textItemDef);
    });
  }

  function registerOrUpdateItem(itemDef) {
    if (spatial.getSnapshot(itemDef.id)) {
      spatial.updateItem(itemDef.id, itemDef);
      return;
    }

    spatial.registerItem(itemDef);
  }

  function getToolbarTextItemDefs(enabled) {
    const xorTextElements = getToolbarXorTextElements(toolbar);

    return xorTextElements.map((element, index) => {
      return {
        id: FONT_TOOLBAR_TEXT_ITEM_IDS[index],
        roles: ["xor-text"],
        element,
        enabled
      };
    });
  }

  function getToolbarItemIds() {
    return [
      FONT_TOOLBAR_ID,
      ...FONT_TOOLBAR_TEXT_ITEM_IDS
    ];
  }
}

function hasSpatialApi(spatial) {
  return Boolean(
    spatial &&
    typeof spatial.registerItem === "function" &&
    typeof spatial.unregisterItem === "function" &&
    typeof spatial.updateItem === "function" &&
    typeof spatial.getSnapshot === "function" &&
    typeof spatial.scheduleUpdate === "function"
  );
}

function createNoopFontToolbarSpatial() {
  return {
    syncToolbar() {},
    scheduleToolbarUpdate() {},
    scheduleSelectedTextUpdate() {},
    destroy() {}
  };
}

function isSpatialElement(element) {
  return Boolean(
    element &&
    typeof element === "object" &&
    element.dataset &&
    element.classList
  );
}

function isToolbarHidden(toolbar) {
  return toolbar.classList.contains("hidden");
}

function getEditableItemId(element) {
  if (!isSpatialElement(element)) {
    return null;
  }

  if (element.dataset.editableKind !== "text") {
    return null;
  }

  const localId = element.dataset.spatialLocalId;

  if (!localId) {
    return null;
  }

  return `${EDITABLE_ITEM_PREFIX}${localId}`;
}

function getToolbarXorTextElements(toolbar) {
  if (typeof toolbar.querySelectorAll !== "function") {
    return [];
  }

  return Array.from(
    toolbar.querySelectorAll("[data-xor-text='true']")
  );
}
