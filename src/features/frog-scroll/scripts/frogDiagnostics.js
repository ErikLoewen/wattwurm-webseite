export function initFrogDiagnostics({ initialLifecycle = "initializing" } = {}) {
  const entries = [];
  let lifecycle = initialLifecycle;
  let reducedMotion = false;

  return {
    add({ code, detail = null } = {}) {
      if (!code) {
        return false;
      }

      entries.push(Object.freeze({ code, detail: cloneAndFreeze(detail) }));
      return true;
    },
    setLifecycle(value) {
      lifecycle = value;
    },
    setReducedMotion(value) {
      reducedMotion = value === true;
    },
    getSnapshot() {
      return Object.freeze({
        lifecycle,
        reducedMotion,
        entries: Object.freeze(entries.map((entry) => Object.freeze({
          code: entry.code,
          detail: cloneAndFreeze(entry.detail)
        })))
      });
    }
  };
}

function cloneAndFreeze(value) {
  if (!value || typeof value !== "object") {
    return value;
  }

  const clone = Array.isArray(value)
    ? value.map(cloneAndFreeze)
    : Object.fromEntries(Object.entries(value).map(([key, child]) => {
      return [key, cloneAndFreeze(child)];
    }));

  return Object.freeze(clone);
}
