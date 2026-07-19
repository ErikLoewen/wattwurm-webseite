import {
  validateOverlapId
} from "./utils/overlapIds.js";

const CALLBACK_NAMES = [
  "onEnter",
  "onUpdate",
  "onLeave"
];

export function initOverlapHookRegistry({
  diagnostics
} = {}) {
  const hooksById = new Map();

  return {
    registerHook,
    unregisterHook,
    getHook,
    hasHook,
    getHookIds,
    clear
  };

  function registerHook({
    id,
    onEnter,
    onUpdate,
    onLeave
  } = {}) {
    const validation = validateOverlapId(id);

    if (!validation.valid) {
      diagnostics?.addInvalidId?.({
        field: "hookId",
        value: id,
        reason: validation.reason
      });
      throw new Error(`Invalid overlap hook ID: ${validation.reason}`);
    }

    if (hooksById.has(id)) {
      diagnostics?.addDuplicateHookRegistration?.({
        hookId: id
      });
      throw new Error(`Duplicate overlap hook ID: ${id}`);
    }

    const callbacks = getValidCallbacks({
      onEnter,
      onUpdate,
      onLeave
    });

    hooksById.set(id, {
      id,
      ...callbacks
    });

    return function unregister() {
      unregisterHook(id);
    };
  }

  function unregisterHook(id) {
    return hooksById.delete(id);
  }

  function getHook(id) {
    const hook = hooksById.get(id);

    if (!hook) {
      return null;
    }

    return {
      ...hook
    };
  }

  function hasHook(id) {
    return hooksById.has(id);
  }

  function getHookIds() {
    return Array.from(hooksById.keys());
  }

  function clear() {
    hooksById.clear();
  }
}

function getValidCallbacks(callbacks) {
  const validCallbacks = {};
  let callbackCount = 0;

  CALLBACK_NAMES.forEach((name) => {
    const callback = callbacks[name];

    if (callback === undefined) {
      return;
    }

    if (typeof callback !== "function") {
      throw new Error(`Overlap hook ${name} must be a function.`);
    }

    validCallbacks[name] = callback;
    callbackCount += 1;
  });

  if (callbackCount === 0) {
    throw new Error("Overlap hook needs at least one callback.");
  }

  return validCallbacks;
}
