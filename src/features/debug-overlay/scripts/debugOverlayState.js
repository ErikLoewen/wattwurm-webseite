export function createDebugOverlayState({ visible = false } = {}) {
  let isVisibleValue = Boolean(visible);

  return {
    show,
    hide,
    toggle,
    isVisible
  };

  function show() {
    if (isVisibleValue) {
      return false;
    }

    isVisibleValue = true;
    return true;
  }

  function hide() {
    if (!isVisibleValue) {
      return false;
    }

    isVisibleValue = false;
    return true;
  }

  function toggle() {
    isVisibleValue = !isVisibleValue;
    return isVisibleValue;
  }

  function isVisible() {
    return isVisibleValue;
  }
}
