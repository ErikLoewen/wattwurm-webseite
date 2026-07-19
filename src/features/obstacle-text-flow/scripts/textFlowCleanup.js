export function initTextFlowCleanup() {
  const cleanupFunctions = [];

  return {
    add(cleanup) {
      if (typeof cleanup !== "function") {
        return;
      }

      cleanupFunctions.push(cleanup);
    },

    run() {
      while (cleanupFunctions.length) {
        const cleanup = cleanupFunctions.pop();

        cleanup();
      }
    },

    getCount() {
      return cleanupFunctions.length;
    }
  };
}
