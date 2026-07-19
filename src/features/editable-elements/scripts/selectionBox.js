import { getEditableElementRect } from "./getEditableElementRect.js";

const HANDLE_NAMES = ["north-west", "north-east", "south-west", "south-east"];

export function initSelectionBox() {
  const selectionBox = createSelectionBox();

  setupSelectionBoxHandles(selectionBox);

  return {
    update(element, elementRect = null) {
      updateSelectionBox(selectionBox, element, elementRect);
    },

    hide() {
      selectionBox.classList.add("hidden");
    },

    contains(element) {
      return selectionBox.contains(element);
    },

    getElement() {
      return selectionBox;
    },

    destroy() {
      selectionBox.remove?.();
    }
  };
}

function createSelectionBox() {
  const box = document.createElement("div");

  box.classList.add("selection-box");
  box.classList.add("hidden");

  document.body.append(box);

  return box;
}

function setupSelectionBoxHandles(selectionBox) {
  HANDLE_NAMES.forEach((handleName) => {
    const handle = document.createElement("div");

    handle.classList.add("resize-handle");
    handle.classList.add(`handle-${handleName}`);
    handle.dataset.handle = handleName;

    selectionBox.append(handle);
  });
}

function updateSelectionBox(selectionBox, element, elementRect = null) {
  const nextRect = elementRect || getEditableElementRect(element);

  if (!nextRect) {
    return;
  }

  selectionBox.style.left = `${nextRect.left + window.scrollX}px`;
  selectionBox.style.top = `${nextRect.top + window.scrollY}px`;
  selectionBox.style.width = `${nextRect.width}px`;
  selectionBox.style.height = `${nextRect.height}px`;

  selectionBox.classList.remove("hidden");
}
