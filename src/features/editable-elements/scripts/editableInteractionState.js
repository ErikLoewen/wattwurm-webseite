import {
  EDITABLE_INTERACTION_ATTRIBUTE,
  isEditableInteractionAllowed
} from "./editableInteraction.js";

export function initEditableInteractionState({
  selectionElement,
  dragElement,
  resizeElement,
  editableSpatial,
  getEditableElements,
  documentNode = globalThis.document,
  MutationObserverClass = globalThis.MutationObserver
} = {}) {
  let observer = null;

  setupObserver();

  return {
    refresh,
    syncElement,
    destroy
  };

  function setupObserver() {
    if (
      typeof MutationObserverClass !== "function" ||
      !documentNode?.body
    ) {
      return;
    }

    observer = new MutationObserverClass((records) => {
      records.forEach((record) => {
        syncElement(record?.target);
      });
    });

    observer.observe(documentNode.body, {
      subtree: true,
      attributes: true,
      attributeFilter: [EDITABLE_INTERACTION_ATTRIBUTE]
    });
  }

  function refresh() {
    getCurrentEditableElements().forEach((element) => {
      syncElement(element);
    });
  }

  function syncElement(element) {
    if (!isKnownEditableElement(element)) {
      return false;
    }

    if (isEditableInteractionAllowed(element)) {
      editableSpatial?.scheduleElementUpdate?.(element);
      return false;
    }

    clearActiveEditorState(element);
    return true;
  }

  function clearActiveEditorState(element) {
    dragElement?.cancelDrag?.({
      element
    });
    resizeElement?.cancelResize?.({
      element
    });

    const selectedElement = selectionElement?.getSelectedElement?.() || null;

    if (
      selectedElement === element ||
      element.classList?.contains?.("is-selected")
    ) {
      selectionElement?.deselectElement?.();
    }

    editableSpatial?.scheduleElementUpdate?.(element);
    editableSpatial?.scheduleSelectionUpdate?.(
      selectionElement?.getSelectedElement?.() || null
    );
  }

  function destroy() {
    observer?.disconnect?.();
    observer = null;
  }

  function isKnownEditableElement(element) {
    if (!element || typeof element !== "object") {
      return false;
    }

    const editableElements = getCurrentEditableElements();

    if (!editableElements.length) {
      return Boolean(element.classList?.contains?.("editable-element"));
    }

    return editableElements.includes(element);
  }

  function getCurrentEditableElements() {
    if (typeof getEditableElements !== "function") {
      return [];
    }

    const elements = getEditableElements();

    return Array.isArray(elements) ? elements : [];
  }
}
