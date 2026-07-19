import {
  TEXT_FLOW_GENERATED_ATTRIBUTE
} from "./textFlowConstants.js";
import {
  hasDomAttribute
} from "./textFlowDomAttributes.js";

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

const INTERACTIVE_TAGS = new Set([
  "A",
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA"
]);

export function extractCanonicalContent({
  sourceElement
} = {}) {
  const parts = [];
  const unsupported = [];

  readNodeChildren({
    node: sourceElement,
    parts,
    unsupported
  });

  const text = normalizeLineEndings(parts.join(""));

  return {
    text,
    signature: createSourceSignature(text),
    empty: text.length === 0,
    supported: unsupported.length === 0,
    unsupported
  };
}

function readNodeChildren({
  node,
  parts,
  unsupported
}) {
  getChildNodes(node).forEach((childNode) => {
    readNode({
      node: childNode,
      parts,
      unsupported
    });
  });
}

function readNode({
  node,
  parts,
  unsupported
}) {
  if (isGeneratedNode(node)) {
    return;
  }

  if (node.nodeType === TEXT_NODE) {
    parts.push(node.nodeValue || "");
    return;
  }

  if (node.nodeType !== ELEMENT_NODE) {
    return;
  }

  const tagName = getTagName(node);

  if (tagName === "BR") {
    parts.push("\n");
    return;
  }

  unsupported.push({
    tagName,
    reason: INTERACTIVE_TAGS.has(tagName) ? "interactive-content" : "unsupported-markup"
  });
}

function isGeneratedNode(node) {
  if (node?.nodeType !== ELEMENT_NODE) {
    return false;
  }

  if (hasDomAttribute(node, TEXT_FLOW_GENERATED_ATTRIBUTE)) {
    return true;
  }

  return Boolean(node.closest?.(`[${TEXT_FLOW_GENERATED_ATTRIBUTE}]`));
}

function getChildNodes(node) {
  if (!node?.childNodes) {
    return [];
  }

  return Array.from(node.childNodes);
}

function getTagName(node) {
  return String(node?.tagName || "").toUpperCase();
}

function normalizeLineEndings(text) {
  return String(text || "").replace(/\r\n?/g, "\n");
}

function createSourceSignature(text) {
  return JSON.stringify({
    text: normalizeLineEndings(text)
  });
}
