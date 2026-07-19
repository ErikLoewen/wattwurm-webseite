import { initFontToolbarSpatial } from "./fontToolbarSpatial.js";
import { initFontToolbarOverlap } from "./fontToolbarOverlap.js";
import { createFontToolbarElement } from "./createFontToolbarElement.js";
import {
  isEditableInteractionAllowed
} from "../../editable-elements/editableInteraction.js";

const FONT_OPTIONS = [
  {
    label: "Default",
    value: ""
  },
  {
    label: "Space Grotesk",
    value: '"Space Grotesk", Arial, Helvetica, sans-serif'
  },
  {
    label: "Fraunces",
    value: '"Fraunces", Georgia, "Times New Roman", serif'
  },
  {
    label: "Anton",
    value: '"Anton", sans-serif'
  },
  {
    label: "Bebas Neue",
    value: '"Bebas Neue", sans-serif'
  },
  {
    label: "Bungee",
    value: '"Bungee", cursive'
  },
  {
    label: "Creepster",
    value: '"Creepster", cursive'
  },
  {
    label: "Lobster",
    value: '"Lobster", cursive'
  },
  {
    label: "Monoton",
    value: '"Monoton", cursive'
  },
  {
    label: "Press Start 2P",
    value: '"Press Start 2P", monospace'
  },
  {
    label: "Rye",
    value: '"Rye", cursive'
  },
  {
    label: "Silkscreen",
    value: '"Silkscreen", monospace'
  },
  {
    label: "Ultra",
    value: '"Ultra", serif'
  },
  {
    label: "Yeseva One",
    value: '"Yeseva One", serif'
  }
];

export function initFontToolbar({
  selectionElement,
  selectionBox,
  xorRendering,
  spatial
}) {
  const {
    toolbar,
    previousButton,
    nextButton,
    fontNameElement
  } = createFontToolbarElement();
  const selectionBoxElement = selectionBox.getElement();
  const handlePreviousButtonClick = makeButtonClickHandler(selectPreviousFont);
  const handleNextButtonClick = makeButtonClickHandler(selectNextFont);
  const handleWheel = makeWheelHandler();

  selectionBoxElement.append(toolbar);
  const toolbarSpatial = initFontToolbarSpatial({
    spatial,
    toolbar
  });
  const toolbarOverlap = initFontToolbarOverlap({
    spatial,
    toolbar
  });

  bindEvents();
  const unsubscribeSelection = setupSelectionChangeEvent();

  refresh();

  function bindEvents() {
    previousButton.addEventListener("click", handlePreviousButtonClick);
    nextButton.addEventListener("click", handleNextButtonClick);
    toolbar.addEventListener("wheel", handleWheel, {
      passive: false
    });
  }

  function setupSelectionChangeEvent() {
    return selectionElement.subscribe(() => {
      refresh();
    });
  }

  function selectPreviousFont() {
    const selectedElement = selectionElement.getSelectedElement();

    if (!isTextElement(selectedElement)) {
      return;
    }

    const currentIndex = getCurrentFontIndex(selectedElement);
    const previousIndex = getWrappedIndex(currentIndex - 1);

    applyFontToSelectedElement(FONT_OPTIONS[previousIndex]);
  }

  function selectNextFont() {
    const selectedElement = selectionElement.getSelectedElement();

    if (!isTextElement(selectedElement)) {
      return;
    }

    const currentIndex = getCurrentFontIndex(selectedElement);
    const nextIndex = getWrappedIndex(currentIndex + 1);

    applyFontToSelectedElement(FONT_OPTIONS[nextIndex]);
  }

  function applyFontToSelectedElement(fontOption) {
    const selectedElement = selectionElement.getSelectedElement();

    if (!isTextElement(selectedElement)) {
      return;
    }

    selectedElement.style.fontFamily = fontOption.value;

    refresh();
    refreshVisualSystems(selectedElement);

    if (document.fonts) {
      document.fonts.ready.then(() => {
        refreshVisualSystems(selectedElement);
      });
    }
  }

  function refreshVisualSystems(selectedElement) {
    selectionBox.update(selectedElement);
    scheduleSelectionUiUpdate();
    toolbarSpatial.scheduleToolbarUpdate();
    toolbarSpatial.scheduleSelectedTextUpdate(selectedElement);
    xorRendering?.scheduleRender?.();
  }

  function scheduleSelectionUiUpdate() {
    if (!hasSpatialScheduleApi(spatial)) {
      return;
    }

    const selectionUiIds = spatial.listItemIds({
      role: "selection-ui",
      enabled: true
    });

    if (!selectionUiIds.length) {
      return;
    }

    spatial.scheduleUpdate({
      ids: selectionUiIds,
      reason: "font-toolbar-selection-ui-update"
    });
  }

  function refresh() {
    const selectedElement = selectionElement.getSelectedElement();

    if (!isTextElement(selectedElement)) {
      toolbar.classList.add("hidden");
      toolbarSpatial.syncToolbar();
      return;
    }

    toolbar.classList.remove("hidden");

    const currentFontIndex = getCurrentFontIndex(selectedElement);
    const currentFont = FONT_OPTIONS[currentFontIndex];

    fontNameElement.textContent = currentFont.label;
    fontNameElement.title = "Scroll to change font";
    toolbarSpatial.syncToolbar();
  }

  function getCurrentFontIndex(element) {
    const currentFontFamily = element.style.fontFamily;

    const matchingIndex = FONT_OPTIONS.findIndex((fontOption) => {
      return fontOption.value === currentFontFamily;
    });

    if (matchingIndex === -1) {
      return 0;
    }

    return matchingIndex;
  }

  function getWrappedIndex(index) {
    if (index < 0) {
      return FONT_OPTIONS.length - 1;
    }

    if (index >= FONT_OPTIONS.length) {
      return 0;
    }

    return index;
  }
  return {
    getElement() {
      return toolbar;
    },

    refresh,

    destroy() {
      previousButton.removeEventListener("click", handlePreviousButtonClick);
      nextButton.removeEventListener("click", handleNextButtonClick);
      toolbar.removeEventListener("wheel", handleWheel);
      unsubscribeSelection();
      toolbarOverlap.destroy();
      toolbarSpatial.destroy();
      toolbar.remove?.();
    }
  };

  function makeWheelHandler() {
    return function handleWheel(event) {
      event.preventDefault();
      event.stopPropagation();

      if (event.deltaY > 0) {
        selectNextFont();
        return;
      }

      selectPreviousFont();
    };
  }
}

function isTextElement(element) {
  if (!(element instanceof Element)) {
    return false;
  }

  return (
    element.dataset.editableKind === "text" &&
    isEditableInteractionAllowed(element)
  );
}

function hasSpatialScheduleApi(spatial) {
  return Boolean(
    spatial &&
    typeof spatial.listItemIds === "function" &&
    typeof spatial.scheduleUpdate === "function"
  );
}

function makeButtonClickHandler(action) {
  return function handleButtonClick(event) {
    event.preventDefault();
    event.stopPropagation();
    action();
  };
}
