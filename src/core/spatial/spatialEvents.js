export function createSpatialEvents() {
  const listeners = new Set();

  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("Spatial event listener must be a function.");
    }

    listeners.add(listener);

    return function unsubscribe() {
      listeners.delete(listener);
    };
  }

  function emit(event) {
    listeners.forEach((listener) => {
      listener(event);
    });
  }

  function destroy() {
    listeners.clear();
  }

  return {
    subscribe,
    emit,
    destroy
  };
}
