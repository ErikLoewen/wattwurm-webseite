import {
  TEXT_FLOW_GENERATED_ATTRIBUTE
} from "./textFlowConstants.js";

const DEBUG_ROOT_CLASS = "obstacle-text-flow-debug";

export function initTextFlowDebugRenderer({
  document
} = {}) {
  let rootElement = null;

  return {
    render,
    clear,
    destroy,
    getElement
  };

  function render({
    enabled = false,
    hostElement,
    snapshot,
    showLabels = false
  } = {}) {
    if (!enabled || !hostElement) {
      clear();
      return {
        changed: false
      };
    }

    const root = getOrCreateRoot(hostElement);

    clearChildren(root);
    (snapshot?.containers || []).forEach((container) => {
      drawContainer({
        document,
        root,
        container,
        showLabels
      });
    });

    return {
      changed: true
    };
  }

  function clear() {
    if (!rootElement) {
      return;
    }

    rootElement.remove();
    rootElement = null;
  }

  function destroy() {
    clear();
  }

  function getElement() {
    return rootElement;
  }

  function getOrCreateRoot(hostElement) {
    if (rootElement && rootElement.parentNode === hostElement) {
      return rootElement;
    }

    clear();
    rootElement = document.createElement("div");
    rootElement.classList.add(DEBUG_ROOT_CLASS);
    rootElement.setAttribute(TEXT_FLOW_GENERATED_ATTRIBUTE, "debug-layer");
    rootElement.setAttribute("data-obstacle-text-flow-debug", "true");
    rootElement.setAttribute("aria-hidden", "true");
    hostElement.append(rootElement);

    return rootElement;
  }
}

function drawContainer({
  document,
  root,
  container,
  showLabels
}) {
  if (!container.containerRect) {
    return;
  }

  root.append(createRectElement({
    document,
    className: "obstacle-text-flow-debug__container",
    rect: container.containerRect,
    label: `container:${container.containerId}`,
    showLabels
  }));

  Object.entries(container.localObstacleRectangles || {}).forEach(([obstacleId, localRect]) => {
    const rect = toViewportRect({
      containerRect: container.containerRect,
      localRect
    });

    if (!rect) {
      return;
    }

    root.append(createRectElement({
      document,
      className: "obstacle-text-flow-debug__obstacle",
      rect,
      label: `obstacle:${obstacleId}`,
      showLabels
    }));
  });

  (container.blockedIntervalsByLineBand || []).forEach((band) => {
    drawBand({
      document,
      root,
      container,
      band,
      showLabels
    });
  });
}

function drawBand({
  document,
  root,
  container,
  band,
  showLabels
}) {
  (band.blockedIntervals || []).forEach((interval) => {
    root.append(createRectElement({
      document,
      className: "obstacle-text-flow-debug__blocked",
      rect: {
        left: container.containerRect.left + interval.start,
        top: container.containerRect.top + band.top,
        width: interval.end - interval.start,
        height: band.bottom - band.top
      },
      label: `blocked:${interval.obstacleId}`,
      showLabels
    }));
  });

  (container.selectedFreeSlots || []).filter((slot) => {
    return slot.top === band.top && slot.bottom === band.bottom;
  }).forEach((slot) => {
    root.append(createRectElement({
      document,
      className: "obstacle-text-flow-debug__slot",
      rect: {
        left: container.containerRect.left + slot.start,
        top: container.containerRect.top + slot.top,
        width: slot.width,
        height: slot.bottom - slot.top
      },
      label: `slot:${container.containerId}`,
      showLabels
    }));
  });
}

function createRectElement({
  document,
  className,
  rect,
  label,
  showLabels
}) {
  const element = document.createElement("div");

  element.classList.add("obstacle-text-flow-debug__rect", className);
  element.setAttribute(TEXT_FLOW_GENERATED_ATTRIBUTE, "debug-geometry");
  element.setAttribute("data-obstacle-text-flow-debug-geometry", "true");
  element.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  element.style.width = `${Math.max(0, rect.width)}px`;
  element.style.height = `${Math.max(0, rect.height)}px`;

  if (showLabels) {
    const labelElement = document.createElement("span");

    labelElement.classList.add("obstacle-text-flow-debug__label");
    labelElement.textContent = label;
    element.append(labelElement);
  }

  return element;
}

function toViewportRect({
  containerRect,
  localRect
}) {
  if (!containerRect || !localRect) {
    return null;
  }

  return {
    left: containerRect.left + localRect.left,
    top: containerRect.top + localRect.top,
    width: localRect.width,
    height: localRect.height
  };
}

function clearChildren(element) {
  while (element?.children?.length) {
    element.children[0].remove();
  }
}
