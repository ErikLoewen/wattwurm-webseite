import {
  HERO_PERSON_STATE_REASON
} from "./heroPersonStateConfig.js";

const OVERLAP_SOURCE_ATTRIBUTE = "data-overlap-source";

export function initHeroPersonOverlapBinding({
  root,
  overlapHooks,
  targetElement,
  imageState,
  config
} = {}) {
  if (!hasOverlapHooks(overlapHooks) || !root || !targetElement) {
    return createNoopBinding();
  }

  let destroyed = false;
  const activePairs = new Set();
  const createdSources = [];
  const sources = bindSources({
    root,
    sourceBindings: config.sourceBindings,
    createdSources
  });
  const sourceIds = sources.map((source) => {
    return source.id;
  });
  const unregisterHook = overlapHooks.registerHook({
    id: config.hookId,
    onEnter(payload) {
      const wasEmpty = activePairs.size === 0;

      activePairs.add(getPairKey(payload));

      if (wasEmpty && activePairs.size > 0) {
        imageState.setStanding();
      }
    },
    onLeave(payload) {
      const didDelete = activePairs.delete(getPairKey(payload));

      if (didDelete && activePairs.size === 0) {
        imageState.setFallen();
      }
    }
  });
  const targetHandle = overlapHooks.registerTarget({
    id: config.targetId,
    hookId: config.hookId,
    element: targetElement,
    meta: {
      owner: HERO_PERSON_STATE_REASON
    }
  });

  syncStateFromRects({
    imageState,
    sources,
    targetElement
  });
  refresh();

  return {
    refresh,
    destroy
  };

  function refresh() {
    if (destroyed) {
      return null;
    }

    const result = overlapHooks.refresh?.() || null;

    overlapHooks.scheduleUpdate?.({
      sourceIds,
      targetIds: [config.targetId],
      reason: HERO_PERSON_STATE_REASON
    });

    return result;
  }

  function destroy() {
    if (destroyed) {
      return;
    }

    unregisterHook();
    targetHandle.unregister();
    activePairs.clear();
    removeCreatedSources(createdSources);
    overlapHooks.refresh?.();
    destroyed = true;
  }
}

function bindSources({
  root,
  sourceBindings = [],
  createdSources
}) {
  return sourceBindings.map((binding) => {
    const element = root.querySelector?.(binding.selector);

    if (!element) {
      return null;
    }

    const currentId = readAttribute(element, OVERLAP_SOURCE_ATTRIBUTE);

    if (currentId) {
      return {
        id: currentId,
        element
      };
    }

    writeAttribute(element, OVERLAP_SOURCE_ATTRIBUTE, binding.id);
    createdSources.push({
      element,
      id: binding.id
    });

    return {
      id: binding.id,
      element
    };
  }).filter(Boolean);
}

function removeCreatedSources(createdSources) {
  createdSources.forEach((source) => {
    if (readAttribute(source.element, OVERLAP_SOURCE_ATTRIBUTE) !== source.id) {
      return;
    }

    source.element.removeAttribute?.(OVERLAP_SOURCE_ATTRIBUTE);
  });
}

function hasOverlapHooks(overlapHooks) {
  return Boolean(
    overlapHooks &&
    typeof overlapHooks.registerHook === "function" &&
    typeof overlapHooks.registerTarget === "function"
  );
}

function getPairKey(payload = {}) {
  const sourceId = payload.sourceItemId || payload.sourceId || "source";
  const targetId = payload.targetItemId || payload.targetId || "target";

  return `${sourceId}::${targetId}`;
}

function syncStateFromRects({
  imageState,
  sources,
  targetElement
}) {
  const targetRect = readRect(targetElement);
  const hasOverlap = sources.some((source) => {
    return rectsOverlap(readRect(source.element), targetRect);
  });

  if (hasOverlap) {
    imageState.setStanding({
      animate: false
    });
    return;
  }

  imageState.setFallen({
    animate: false
  });
}

function readRect(element) {
  if (typeof element?.getBoundingClientRect !== "function") {
    return null;
  }

  const rect = element.getBoundingClientRect();

  if (!rect) {
    return null;
  }

  const width = Number(rect.width);
  const height = Number(rect.height);
  const left = Number(rect.left);
  const top = Number(rect.top);

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }

  return {
    left,
    top,
    right: Number.isFinite(rect.right) ? Number(rect.right) : left + width,
    bottom: Number.isFinite(rect.bottom) ? Number(rect.bottom) : top + height
  };
}

function rectsOverlap(sourceRect, targetRect) {
  if (!sourceRect || !targetRect) {
    return false;
  }

  return !(
    sourceRect.right <= targetRect.left ||
    sourceRect.left >= targetRect.right ||
    sourceRect.bottom <= targetRect.top ||
    sourceRect.top >= targetRect.bottom
  );
}

function readAttribute(element, name) {
  if (typeof element?.getAttribute === "function") {
    return element.getAttribute(name) || "";
  }

  return element?.dataset?.[getDatasetKey(name)] || "";
}

function writeAttribute(element, name, value) {
  if (typeof element?.setAttribute === "function") {
    element.setAttribute(name, value);
    return;
  }

  element.dataset[getDatasetKey(name)] = value;
}

function getDatasetKey(name) {
  return name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
    return letter.toUpperCase();
  });
}

function createNoopBinding() {
  return {
    refresh() {
      return null;
    },
    destroy() {}
  };
}
