import "./font-controls.css";

import { initFontToolbar } from "./scripts/fontToolbar.js";

export function initFontControls({
  selectionElement,
  selectionBox,
  xorRendering,
  spatial
} = {}) {
  const fontToolbar = initFontToolbar({
    selectionElement,
    selectionBox,
    xorRendering,
    spatial
  });

  return {
    getElement() {
      return fontToolbar.getElement();
    },

    refresh() {
      fontToolbar.refresh();
    },

    destroy() {
      fontToolbar.destroy?.();
    }
  };
}
