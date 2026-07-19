import {
  isEditableInteractionAllowed
} from "./editableInteraction.js";

const DEFAULT_EDITABLE_SELECTOR = ".editable-element";

export function findEditableInteractionCandidateFromPoint({
  documentNode = globalThis.document,
  event = null,
  clientX = event?.clientX,
  clientY = event?.clientY,
  editableSelector = DEFAULT_EDITABLE_SELECTOR,
  editableElements = null,
  getEditableElements = null
} = {}) {
  const knownElements = getKnownEditableElements({
    editableElements,
    getEditableElements
  });
  const pointElements = getElementsFromPoint({
    documentNode,
    event,
    clientX,
    clientY
  });
  const seenCandidates = new Set();

  for (const pointElement of pointElements) {
    const candidate = findClosestEditableElement(
      pointElement,
      editableSelector
    );

    if (!candidate || seenCandidates.has(candidate)) {
      continue;
    }

    seenCandidates.add(candidate);

    if (knownElements && !knownElements.has(candidate)) {
      continue;
    }

    if (!isEditableInteractionAllowed(candidate)) {
      continue;
    }

    return candidate;
  }

  return null;
}

function getKnownEditableElements({
  editableElements,
  getEditableElements
}) {
  const elements = typeof getEditableElements === "function"
    ? getEditableElements()
    : editableElements;

  if (!Array.isArray(elements)) {
    return null;
  }

  return new Set(elements);
}

function getElementsFromPoint({
  documentNode,
  event,
  clientX,
  clientY
}) {
  const target = event?.target || null;
  const elements = [];

  if (
    Number.isFinite(clientX) &&
    Number.isFinite(clientY) &&
    typeof documentNode?.elementsFromPoint === "function"
  ) {
    elements.push(...documentNode.elementsFromPoint(clientX, clientY));
  }

  if (target && !elements.includes(target)) {
    elements.push(target);
  }

  return elements;
}

function findClosestEditableElement(element, editableSelector) {
  let currentElement = element;

  while (currentElement && typeof currentElement === "object") {
    if (matchesEditableSelector(currentElement, editableSelector)) {
      return currentElement;
    }

    currentElement = currentElement.parentElement || currentElement.parentNode || null;
  }

  return null;
}

function matchesEditableSelector(element, editableSelector) {
  if (!element || typeof element !== "object") {
    return false;
  }

  if (typeof element.matches === "function") {
    return element.matches(editableSelector);
  }

  if (editableSelector === DEFAULT_EDITABLE_SELECTOR) {
    return Boolean(element.classList?.contains?.("editable-element"));
  }

  return false;
}
