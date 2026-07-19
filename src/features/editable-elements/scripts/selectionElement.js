import {
  isEditableInteractionAllowed
} from "./editableInteraction.js";
import {
  findEditableInteractionCandidateFromPoint
} from "./editableInteractionPicking.js";

export function initSelectionElement({
  editableElements,
  getEditableElements,
  editableSelector,
  selectionBox,
  documentNode = globalThis.document
}) {
  let selectedElement = null;
  let readSelectionRect = null;
  const selectionChangeListeners = new Set();
  const cleanupFunctions = [];

  setupDocumentClickEvent();
  deselectElement();

  function setupDocumentClickEvent() {
    const handleDocumentClick = (event) => {
      if (event?.target && selectionBox.contains(event.target)) {
        return;
      }

      const nextElement = findEditableInteractionCandidateFromPoint({
        documentNode,
        event,
        editableElements,
        getEditableElements,
        editableSelector
      });

      if (nextElement) {
        selectElement(nextElement);
        return;
      }

      deselectElement();
    };

    documentNode?.addEventListener?.("click", handleDocumentClick);
    cleanupFunctions.push(() => {
      documentNode?.removeEventListener?.("click", handleDocumentClick);
    });
  }

  function selectElement(element) {
    if (!isEditableInteractionAllowed(element)) {
      if (selectedElement === element) {
        deselectElement();
      }

      return false;
    }

    if (selectedElement) {
      selectedElement.classList.remove("is-selected");
    }

    selectedElement = element;
    selectedElement.classList.add("is-selected");

    selectionBox.update(selectedElement);

    const selectionRect = readSelectionRect?.(selectedElement) || null;

    if (selectionRect) {
      selectionBox.update(selectedElement, selectionRect);
    }

    notifySelectionChange();
    return true;
  }

  function deselectElement() {
    if (selectedElement) {
      selectedElement.classList.remove("is-selected");
    }

    selectedElement = null;

    selectionBox.hide();
    notifySelectionChange();
  }

  function getSelectedElement() {
    if (
      selectedElement &&
      !isEditableInteractionAllowed(selectedElement)
    ) {
      deselectElement();
    }

    return selectedElement;
  }

  function subscribe(listener) {
    selectionChangeListeners.add(listener);

    return function unsubscribe() {
      selectionChangeListeners.delete(listener);
    };
  }

  function setSelectionRectReader(reader) {
    if (typeof reader !== "function") {
      readSelectionRect = null;
      return;
    }

    readSelectionRect = reader;
  }

  function notifySelectionChange() {
    selectionChangeListeners.forEach((listener) => {
      listener({
        selectedElement
      });
    });
  }

  return {
    getSelectedElement,
    selectElement,
    deselectElement,
    subscribe,
    setSelectionRectReader,

    destroy() {
      if (selectedElement) {
        selectedElement.classList.remove("is-selected");
      }

      selectedElement = null;
      readSelectionRect = null;
      selectionChangeListeners.clear();
      cleanupFunctions.forEach((cleanup) => {
        cleanup();
      });
    }
  };
}
