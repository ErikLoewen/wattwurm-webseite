export function bindDebugOverlayKeyboard({
  toggle,
  target = globalThis.window,
  key = "d"
} = {}) {
  if (typeof toggle !== "function" || typeof target?.addEventListener !== "function") {
    return {
      destroy() {}
    };
  }

  function handleKeyDown(event) {
    if (!isToggleEvent(event, key)) {
      return;
    }

    event.preventDefault?.();
    toggle();
  }

  target.addEventListener("keydown", handleKeyDown);

  return {
    destroy() {
      target.removeEventListener?.("keydown", handleKeyDown);
    }
  };
}

function isToggleEvent(event, key) {
  if (!event || event.repeat) {
    return false;
  }

  if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) {
    return false;
  }

  const eventKey = String(event.key || event.code || "").toLowerCase();
  const normalizedKey = String(key).toLowerCase();

  return eventKey === normalizedKey || eventKey === `key${normalizedKey}`;
}
