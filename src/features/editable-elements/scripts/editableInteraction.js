export const EDITABLE_INTERACTION_ATTRIBUTE = "data-editable-interaction";
export const EDITABLE_INTERACTION_EDITABLE = "editable";
export const EDITABLE_INTERACTION_LOCKED = "locked";

export function getEditableInteractionMode(element) {
  if (!isDatasetElement(element)) {
    return EDITABLE_INTERACTION_LOCKED;
  }

  const value = element.dataset.editableInteraction;

  if (value === undefined) {
    return EDITABLE_INTERACTION_EDITABLE;
  }

  if (value === EDITABLE_INTERACTION_EDITABLE) {
    return EDITABLE_INTERACTION_EDITABLE;
  }

  return EDITABLE_INTERACTION_LOCKED;
}

export function isEditableInteractionAllowed(element) {
  return getEditableInteractionMode(element) === EDITABLE_INTERACTION_EDITABLE;
}

export function isEditableInteractionLocked(element) {
  return getEditableInteractionMode(element) === EDITABLE_INTERACTION_LOCKED;
}

function isDatasetElement(element) {
  return Boolean(
    element &&
    typeof element === "object" &&
    element.dataset
  );
}
