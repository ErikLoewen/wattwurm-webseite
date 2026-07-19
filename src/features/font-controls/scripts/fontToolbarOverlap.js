const FONT_TOOLBAR_ID = "font-toolbar";
const FONT_TOOLBAR_RULE_ID = "selection-ui-overlaps-font-toolbar";

export function initFontToolbarOverlap({
  spatial,
  toolbar
} = {}) {
  if (!hasSpatialRuleApi(spatial) || !isSpatialElement(toolbar)) {
    return createNoopFontToolbarOverlap();
  }

  const activeSourceIds = new Set();
  const ruleRef = spatial.registerRule({
    id: FONT_TOOLBAR_RULE_ID,
    sourceRole: "selection-ui",
    targetRole: "font-toolbar",
    match: "overlap"
  });
  const unsubscribe = spatial.subscribe((event) => {
    handleRelationEvent(event);
  });

  return {
    destroy
  };

  function destroy() {
    unsubscribe();
    ruleRef.unregister();
    activeSourceIds.clear();
    syncToolbarState();
  }

  function handleRelationEvent(event) {
    if (!isToolbarRelationEvent(event)) {
      return;
    }

    if (event.type === "relation-leave") {
      activeSourceIds.delete(event.sourceId);
      syncToolbarState();
      return;
    }

    activeSourceIds.add(event.sourceId);
    syncToolbarState();
  }

  function syncToolbarState() {
    if (activeSourceIds.size) {
      toolbar.dataset.overlapsSelectionUi = "true";
      return;
    }

    delete toolbar.dataset.overlapsSelectionUi;
  }
}

function hasSpatialRuleApi(spatial) {
  return Boolean(
    spatial &&
    typeof spatial.registerRule === "function" &&
    typeof spatial.subscribe === "function"
  );
}

function createNoopFontToolbarOverlap() {
  return {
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

function isToolbarRelationEvent(event) {
  return Boolean(
    event &&
    (event.type === "relation-enter" || event.type === "relation-update" || event.type === "relation-leave") &&
    event.ruleId === FONT_TOOLBAR_RULE_ID &&
    event.targetId === FONT_TOOLBAR_ID
  );
}
