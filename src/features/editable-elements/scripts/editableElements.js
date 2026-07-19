const EDITABLE_SELECTOR = ".editable-element";

let editableElements = [];

export function initEditableElements() {
  updateEditableElements();
  setupEditableElementData();

  return {
    getAll() {
      return editableElements;
    },

    getSelector() {
      return EDITABLE_SELECTOR;
    },

    update() {
      updateEditableElements();
      setupEditableElementData();
    }
  };
}

function updateEditableElements() {
  editableElements = Array.from(document.querySelectorAll(EDITABLE_SELECTOR));
}

function setupEditableElementData() {
  editableElements.forEach((element) => {
    const kind = getEditableType(element);

    element.dataset.editableKind = kind;
  });
}

function getEditableType(element) {
  if (element.tagName === "IMG") {
    return "image";
  }

  if (
    element.tagName === "P" ||
    element.tagName === "H1" ||
    element.tagName === "H2" ||
    element.tagName === "H3" ||
    element.tagName === "H4" ||
    element.tagName === "H5" ||
    element.tagName === "H6" ||
    element.tagName === "SPAN" ||
    element.tagName === "DIV"
  ) {
    return "text";
  }

  return "container";
}