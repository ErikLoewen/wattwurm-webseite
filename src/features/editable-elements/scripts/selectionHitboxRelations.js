const SELECTION_UI_RULE_ID = "selection-ui-overlaps-editable-element";
const RESIZE_HANDLE_RULE_ID = "resize-handle-overlaps-editable-element";

export function initSelectionHitboxRelations({
  spatial,
  selectionBox
} = {}) {
  const selectionBoxElement = selectionBox?.getElement?.() || null;

  if (!hasSpatialRuleApi(spatial) || !isSpatialElement(selectionBoxElement)) {
    return createNoopSelectionHitboxRelations();
  }

  const activePairsByRuleId = new Map([
    [SELECTION_UI_RULE_ID, new Set()],
    [RESIZE_HANDLE_RULE_ID, new Set()]
  ]);
  const ruleRefs = [
    spatial.registerRule({
      id: SELECTION_UI_RULE_ID,
      sourceRole: "selection-ui",
      targetRole: "editable-element",
      match: "overlap"
    }),
    spatial.registerRule({
      id: RESIZE_HANDLE_RULE_ID,
      sourceRole: "resize-handle",
      targetRole: "editable-element",
      match: "overlap"
    })
  ];
  const unsubscribe = spatial.subscribe((event) => {
    handleRelationEvent(event);
  });

  return {
    destroy
  };

  function destroy() {
    unsubscribe();
    ruleRefs.forEach((ruleRef) => {
      ruleRef.unregister();
    });
    activePairsByRuleId.forEach((pairs) => {
      pairs.clear();
    });
    syncSelectionBoxState();
  }

  function handleRelationEvent(event) {
    if (!isSupportedRelationEvent(event)) {
      return;
    }

    const activePairs = activePairsByRuleId.get(event.ruleId);
    const pairKey = makePairKey(event.sourceId, event.targetId);

    if (!activePairs) {
      return;
    }

    if (event.type === "relation-leave") {
      activePairs.delete(pairKey);
      syncSelectionBoxState();
      return;
    }

    activePairs.add(pairKey);
    syncSelectionBoxState();
  }

  function syncSelectionBoxState() {
    setSelectionBoxFlag({
      name: "overlapsEditableElement",
      enabled: activePairsByRuleId.get(SELECTION_UI_RULE_ID).size > 0
    });
    setSelectionBoxFlag({
      name: "handleOverlapsEditableElement",
      enabled: activePairsByRuleId.get(RESIZE_HANDLE_RULE_ID).size > 0
    });
  }

  function setSelectionBoxFlag({
    name,
    enabled
  }) {
    if (enabled) {
      selectionBoxElement.dataset[name] = "true";
      return;
    }

    delete selectionBoxElement.dataset[name];
  }
}

function hasSpatialRuleApi(spatial) {
  return Boolean(
    spatial &&
    typeof spatial.registerRule === "function" &&
    typeof spatial.subscribe === "function"
  );
}

function createNoopSelectionHitboxRelations() {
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

function isSupportedRelationEvent(event) {
  return Boolean(
    event &&
    (event.type === "relation-enter" || event.type === "relation-update" || event.type === "relation-leave") &&
    (event.ruleId === SELECTION_UI_RULE_ID || event.ruleId === RESIZE_HANDLE_RULE_ID)
  );
}

function makePairKey(sourceId, targetId) {
  return `${sourceId}::${targetId}`;
}
