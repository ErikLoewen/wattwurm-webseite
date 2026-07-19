export function getElementsByAttribute(root, attributeName) {
  if (!root || typeof root.querySelectorAll !== "function") {
    return [];
  }

  const selector = `[${attributeName}]`;
  const elements = Array.from(root.querySelectorAll(selector));

  if (typeof root.matches === "function" && root.matches(selector)) {
    return [
      root,
      ...elements
    ];
  }

  return elements;
}

export function readDataAttribute(element, name) {
  if (typeof element?.getAttribute === "function") {
    return element.getAttribute(name);
  }

  return element?.dataset?.[getDatasetKey(name)];
}

export function hasDataAttribute(element, name) {
  if (typeof element?.hasAttribute === "function") {
    return element.hasAttribute(name);
  }

  return Object.prototype.hasOwnProperty.call(
    element?.dataset || {},
    getDatasetKey(name)
  );
}

function getDatasetKey(name) {
  return name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
    return letter.toUpperCase();
  });
}
