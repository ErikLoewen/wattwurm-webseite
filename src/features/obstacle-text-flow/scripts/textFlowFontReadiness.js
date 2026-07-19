export function initTextFlowFontReadiness({
  document,
  onReady
} = {}) {
  let destroyed = false;
  let observedReadyPromise = null;

  return {
    wait,
    destroy
  };

  function wait(reason = "font-ready") {
    const readyPromise = document?.fonts?.ready;

    if (
      destroyed ||
      !readyPromise ||
      typeof readyPromise.then !== "function" ||
      readyPromise === observedReadyPromise
    ) {
      return null;
    }

    observedReadyPromise = readyPromise;
    readyPromise.then(() => {
      if (destroyed) {
        return;
      }

      onReady?.({
        reason
      });
    }, () => {});

    return readyPromise;
  }

  function destroy() {
    destroyed = true;
  }
}
