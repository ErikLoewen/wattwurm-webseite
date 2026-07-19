import {
  TEXT_FLOW_GENERATED_ATTRIBUTE
} from "./textFlowConstants.js";
import {
  hasDomAttribute
} from "./textFlowDomAttributes.js";

export function initTextFlowObservers({
  root,
  window,
  onMutation
} = {}) {
  const MutationObserver = window?.MutationObserver;

  if (typeof MutationObserver !== "function") {
    return createNoopObservers();
  }

  const observer = new MutationObserver((records = []) => {
    if (records.length && records.every(isGeneratedMutationRecord)) {
      return;
    }

    onMutation?.({
      reason: getMutationReason(records)
    });
  });

  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      "class",
      "style",
      "lang",
      "dir",
      "data-obstacle-text-flow-root",
      "data-obstacle-text-flow-source",
      "data-obstacle-text-flow-obstacle",
      "data-obstacle-text-flow-group",
      "data-obstacle-text-flow-safety",
      "data-obstacle-text-flow-disabled"
    ]
  });

  return {
    destroy() {
      observer.disconnect();
    }
  };
}

function createNoopObservers() {
  return {
    destroy() {}
  };
}

function getMutationReason(records = []) {
  const attributeNames = records.map((record) => {
    return record.attributeName || "";
  });

  if (records.some((record) => {
    return record.type === "characterData";
  })) {
    return "source-text-mutation";
  }

  if (attributeNames.some(isTypographyAttribute)) {
    return "typography-mutation";
  }

  if (attributeNames.some(isTextFlowDeclarationAttribute)) {
    return "text-flow-declaration-mutation";
  }

  if (records.some((record) => {
    return record.type === "childList";
  })) {
    return "source-markup-mutation";
  }

  return "source-mutation";
}

function isTypographyAttribute(attributeName) {
  return ["class", "style", "lang", "dir"].includes(attributeName);
}

function isTextFlowDeclarationAttribute(attributeName) {
  return [
    "data-obstacle-text-flow-root",
    "data-obstacle-text-flow-source",
    "data-obstacle-text-flow-obstacle",
    "data-obstacle-text-flow-group",
    "data-obstacle-text-flow-safety",
    "data-obstacle-text-flow-disabled"
  ].includes(attributeName);
}

function isGeneratedMutationRecord(record) {
  const changedNodes = [
    ...Array.from(record.addedNodes || []),
    ...Array.from(record.removedNodes || [])
  ].filter(Boolean);

  if (changedNodes.length) {
    return changedNodes.every(isGeneratedNode);
  }

  return isGeneratedNode(record.target);
}

function isGeneratedNode(node) {
  if (!node || node.nodeType === 3) {
    return false;
  }

  if (hasDomAttribute(node, TEXT_FLOW_GENERATED_ATTRIBUTE)) {
    return true;
  }

  return Boolean(node.closest?.(`[${TEXT_FLOW_GENERATED_ATTRIBUTE}]`));
}
