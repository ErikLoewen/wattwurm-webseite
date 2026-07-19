export function initXorRenderingRefresh({
  root,
  scheduleRootUpdate = function scheduleRootUpdate() {},
  scheduleRender
}) {
  const cleanupFunctions = [];

  setupWindowResizeRefresh();
  setupWindowScrollRefresh();
  setupWindowLoadRefresh();
  setupFontRefresh();
  setupDomRefresh();

  function setupWindowResizeRefresh() {
    const handleResize = () => {
      scheduleRootUpdate();
      scheduleRender();
    };

    window.addEventListener("resize", handleResize);

    cleanupFunctions.push(() => {
      window.removeEventListener("resize", handleResize);
    });
  }

  function setupWindowScrollRefresh() {
    const handleScroll = () => {
      scheduleRootUpdate();
      scheduleRender();
    };

    window.addEventListener("scroll", handleScroll, true);

    cleanupFunctions.push(() => {
      window.removeEventListener("scroll", handleScroll, true);
    });
  }

  function setupWindowLoadRefresh() {
    const handleLoad = () => {
      scheduleRootUpdate();
      scheduleRender();
    };

    window.addEventListener("load", handleLoad);

    cleanupFunctions.push(() => {
      window.removeEventListener("load", handleLoad);
    });
  }

  function setupFontRefresh() {
    if (!document.fonts) {
      return;
    }

    document.fonts.ready.then(() => {
      scheduleRootUpdate();
      scheduleRender();
    });
  }

  function setupDomRefresh() {
    if (typeof MutationObserver !== "function") {
      return;
    }

    const observer = new MutationObserver(() => {
      scheduleRootUpdate();
      scheduleRender();
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "class",
        "style",
        "data-xor-text",
        "data-editable-kind"
      ],
      characterData: true
    });

    cleanupFunctions.push(() => {
      observer.disconnect();
    });
  }

  function destroy() {
    cleanupFunctions.forEach((cleanup) => {
      cleanup();
    });
  }

  return {
    destroy
  };
}
