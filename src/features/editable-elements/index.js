import "./editable-elements.css";

import { initSelectionBox } from "./scripts/selectionBox.js";
import { initEditableElements } from "./scripts/editableElements.js";
import { initSelectionElement } from "./scripts/selectionElement.js";
import { initDragElement } from "./scripts/dragElement.js";
import { initResizeElement } from "./scripts/resizeElement.js";
import { initSelectionRefresh } from "./scripts/selectionRefresh.js";
import { initEditableSpatial } from "./scripts/editableSpatial.js";
import { initSelectionHitboxRelations } from "./scripts/selectionHitboxRelations.js";
import { initEditableInteractionState } from "./scripts/editableInteractionState.js";

export function initEditableElementsFeature({
  spatial
} = {}) {
  const selectionBox = initSelectionBox();
  const editableElements = initEditableElements();
  const getEditableElements = () => {
    return editableElements.getAll();
  };

  const selectionElement = initSelectionElement({
    editableElements: getEditableElements(),
    getEditableElements,
    editableSelector: editableElements.getSelector(),
    selectionBox
  });

  const editableSpatial = initEditableSpatial({
    spatial,
    editableElements: editableElements.getAll(),
    selectionBox,
    selectionElement
  });
  const selectionHitboxRelations = initSelectionHitboxRelations({
    spatial,
    selectionBox
  });

  selectionElement.setSelectionRectReader?.((element) => {
    return editableSpatial.getSelectionRect(element);
  });

  const dragElement = initDragElement({
    editableElements: getEditableElements(),
    getEditableElements,
    editableSelector: editableElements.getSelector(),
    selectionElement,
    selectionBox,
    editableSpatial
  });

  const resizeElement = initResizeElement({
    selectionElement,
    selectionBox,
    editableSpatial
  });

  const selectionRefresh = initSelectionRefresh({
    selectionElement,
    selectionBox,
    editableSpatial
  });
  const editableInteractionState = initEditableInteractionState({
    selectionElement,
    dragElement,
    resizeElement,
    editableSpatial,
    getEditableElements
  });

  return {
    selectionBox,
    editableElements,
    selectionElement,
    dragElement,
    resizeElement,
    selectionRefresh,

    getEditableElements() {
      return editableElements.getAll();
    },

    refreshEditableElements() {
      editableElements.update();
      editableSpatial.syncEditableElements(editableElements.getAll());
      editableInteractionState.refresh();

      return editableElements.getAll();
    },

    destroy() {
      editableInteractionState.destroy?.();
      selectionRefresh.destroy?.();
      dragElement.destroy?.();
      resizeElement.destroy?.();
      selectionHitboxRelations.destroy?.();
      editableSpatial.destroy?.();
      selectionElement.destroy?.();
      selectionBox.destroy?.();
    }
  };
}
