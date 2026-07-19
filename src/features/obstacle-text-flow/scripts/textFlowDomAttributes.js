export function getDomAttribute(element, attributeName) {
  if (!element || typeof attributeName !== "string") {
    return "";
  }

  if (typeof element.getAttribute === "function") {
    return element.getAttribute(attributeName) || "";
  }

  const datasetKey = toDatasetKey(attributeName.replace(/^data-/, ""));

  return element.dataset?.[datasetKey] || "";
}

export function hasDomAttribute(element, attributeName) {
  if (!element || typeof attributeName !== "string") {
    return false;
  }

  if (typeof element.hasAttribute === "function") {
    return element.hasAttribute(attributeName);
  }

  const datasetKey = toDatasetKey(attributeName.replace(/^data-/, ""));

  return element.dataset?.[datasetKey] !== undefined;
}

export function toDatasetKey(attributeName) {
  return attributeName.replace(/-([a-z])/g, (_, char) => {
    return char.toUpperCase();
  });
}
