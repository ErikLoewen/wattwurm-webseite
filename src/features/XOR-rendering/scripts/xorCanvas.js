const MAX_RENDER_PIXEL_RATIO = 1;

export function initXorCanvas({
  root
}) {
  ensureRootCanPositionAbsoluteChildren(root);

  const canvas = createXorCanvas(root);

  function resize(rootRect = root.getBoundingClientRect()) {
    resizeCanvasToRoot(canvas, rootRect);
  }

  resize(root.getBoundingClientRect());

  return {
    resize,
    destroy,

    getElement() {
      return canvas;
    }
  };

  function destroy() {
    canvas.remove?.();
  }
}

function createXorCanvas(root) {
  const canvas = document.createElement("canvas");

  canvas.classList.add("xor-rendering-canvas");

  root.prepend(canvas);

  return canvas;
}

function resizeCanvasToRoot(canvas, rootRect) {
  const pixelRatio = getRenderPixelRatio();

  const nextWidth = Math.max(1, Math.round(rootRect.width * pixelRatio));
  const nextHeight = Math.max(1, Math.round(rootRect.height * pixelRatio));

  if (canvas.width !== nextWidth) {
    canvas.width = nextWidth;
  }

  if (canvas.height !== nextHeight) {
    canvas.height = nextHeight;
  }

  const nextStyleWidth = `${rootRect.width}px`;
  const nextStyleHeight = `${rootRect.height}px`;

  if (canvas.style.width !== nextStyleWidth) {
    canvas.style.width = nextStyleWidth;
  }

  if (canvas.style.height !== nextStyleHeight) {
    canvas.style.height = nextStyleHeight;
  }
}

function getRenderPixelRatio() {
  const devicePixelRatio = window.devicePixelRatio || 1;

  return Math.min(devicePixelRatio, MAX_RENDER_PIXEL_RATIO);
}

function ensureRootCanPositionAbsoluteChildren(root) {
  const computedStyle = window.getComputedStyle(root);

  if (computedStyle.position !== "static") {
    return;
  }

  root.style.position = "relative";
}
