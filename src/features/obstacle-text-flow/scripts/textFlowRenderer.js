import {
  TEXT_FLOW_GENERATED_ATTRIBUTE,
  TEXT_FLOW_LINE_CLASS,
  TEXT_FLOW_SOURCE_HIDDEN_ATTRIBUTE,
  TEXT_FLOW_VISUAL_LAYER_CLASS
} from "./textFlowConstants.js";

export function initTextFlowRenderer({
  document,
  window
} = {}) {
  const recordsByContainerId = new Map();

  return {
    render,
    clearContainer,
    getGeneratedOutputCount,
    getContainerOutputCount,
    destroy
  };

  function render({
    containerId,
    containerElement,
    sourceElement,
    typographySnapshot,
    layout
  } = {}) {
    if (!containerId || !containerElement || !sourceElement || !layout) {
      return {
        changed: false,
        lineCount: 0
      };
    }

    const lines = normalizeLines(layout.lines);

    if (!lines.length) {
      return clearContainer(containerId);
    }

    const signature = createRenderSignature({
      lines,
      typographySnapshot,
      layout
    });
    const record = getOrCreateRecord({
      containerId,
      containerElement,
      sourceElement
    });

    if (record.signature === signature) {
      return {
        changed: false,
        lineCount: record.lineNodes.length
      };
    }

    hideSource(sourceElement);
    syncLayerTypography({
      layer: record.layer,
      typographySnapshot
    });
    syncLineNodes({
      record,
      lines,
      typographySnapshot
    });
    record.signature = signature;

    return {
      changed: true,
      lineCount: lines.length
    };
  }

  function clearContainer(containerId) {
    const record = recordsByContainerId.get(containerId);

    if (!record) {
      return {
        changed: false,
        lineCount: 0
      };
    }

    restoreSource(record.sourceElement);
    restoreContainerPosition(record);
    record.layer.remove?.();
    recordsByContainerId.delete(containerId);

    return {
      changed: true,
      lineCount: 0
    };
  }

  function getGeneratedOutputCount() {
    let count = 0;

    recordsByContainerId.forEach((record) => {
      count += 1 + record.lineNodes.length;
    });

    return count;
  }

  function getContainerOutputCount(containerId) {
    const record = recordsByContainerId.get(containerId);

    if (!record) {
      return 0;
    }

    return 1 + record.lineNodes.length;
  }

  function destroy() {
    Array.from(recordsByContainerId.keys()).forEach((containerId) => {
      clearContainer(containerId);
    });
  }

  function getOrCreateRecord({
    containerId,
    containerElement,
    sourceElement
  }) {
    const existingRecord = recordsByContainerId.get(containerId);

    if (existingRecord) {
      existingRecord.containerElement = containerElement;
      existingRecord.sourceElement = sourceElement;

      return existingRecord;
    }

    const record = {
      containerElement,
      sourceElement,
      layer: createVisualLayer({
        containerId
      }),
      lineNodes: [],
      signature: "",
      originalInlinePosition: containerElement.style?.position || "",
      didSetContainerPosition: false
    };

    ensureContainerPosition(record);
    containerElement.append(record.layer);
    recordsByContainerId.set(containerId, record);

    return record;
  }

  function createVisualLayer({
    containerId
  }) {
    const layer = document.createElement("div");

    layer.classList.add(TEXT_FLOW_VISUAL_LAYER_CLASS);
    layer.setAttribute(TEXT_FLOW_GENERATED_ATTRIBUTE, "visual-layer");
    layer.setAttribute("data-obstacle-text-flow-container-id", containerId);
    layer.setAttribute("aria-hidden", "true");

    return layer;
  }

  function createLineElement(index) {
    const line = document.createElement("span");

    line.classList.add(TEXT_FLOW_LINE_CLASS);
    line.setAttribute(TEXT_FLOW_GENERATED_ATTRIBUTE, "line");
    line.setAttribute("data-obstacle-text-flow-line-index", String(index));

    return line;
  }

  function syncLineNodes({
    record,
    lines,
    typographySnapshot
  }) {
    while (record.lineNodes.length > lines.length) {
      const lineNode = record.lineNodes.pop();

      lineNode.remove?.();
    }

    lines.forEach((line, index) => {
      let lineNode = record.lineNodes[index];

      if (!lineNode) {
        lineNode = createLineElement(index);
        record.lineNodes.push(lineNode);
        record.layer.append(lineNode);
      }

      lineNode.setAttribute("data-obstacle-text-flow-line-index", String(index));
      updateLineNode({
        lineNode,
        line,
        typographySnapshot
      });
    });
  }

  function updateLineNode({
    lineNode,
    line,
    typographySnapshot
  }) {
    setTextIfChanged(lineNode, line.text);
    setStyleIfChanged(lineNode, "left", toPx(line.x));
    setStyleIfChanged(lineNode, "top", toPx(line.y));
    setStyleIfChanged(lineNode, "width", toPx(line.availableWidth));
    setStyleIfChanged(lineNode, "lineHeight", toLineHeight(line.lineHeight, typographySnapshot));
    setStyleIfChanged(lineNode, "font", typographySnapshot?.font || "");
    setStyleIfChanged(lineNode, "letterSpacing", `${Number(typographySnapshot?.letterSpacingPx) || 0}px`);
    setStyleIfChanged(lineNode, "direction", typographySnapshot?.direction || "ltr");
  }

  function syncLayerTypography({
    layer,
    typographySnapshot
  }) {
    setStyleIfChanged(layer, "direction", typographySnapshot?.direction || "ltr");
  }

  function ensureContainerPosition(record) {
    const position = getComputedPosition(record.containerElement);

    if (position !== "static") {
      return;
    }

    record.containerElement.style.position = "relative";
    record.didSetContainerPosition = true;
  }

  function restoreContainerPosition(record) {
    if (!record.didSetContainerPosition) {
      return;
    }

    if (record.originalInlinePosition) {
      record.containerElement.style.position = record.originalInlinePosition;
      return;
    }

    record.containerElement.style.removeProperty?.("position");
    delete record.containerElement.style.position;
  }

  function getComputedPosition(element) {
    if (typeof window?.getComputedStyle !== "function") {
      return element?.style?.position || "static";
    }

    return window.getComputedStyle(element)?.position || "static";
  }
}

function hideSource(sourceElement) {
  sourceElement.setAttribute(TEXT_FLOW_SOURCE_HIDDEN_ATTRIBUTE, "true");
}

function restoreSource(sourceElement) {
  sourceElement.removeAttribute?.(TEXT_FLOW_SOURCE_HIDDEN_ATTRIBUTE);
}

function normalizeLines(lines) {
  if (!Array.isArray(lines)) {
    return [];
  }

  return lines.map((line) => {
    return {
      text: String(line.text || ""),
      x: normalizeNumber(line.x),
      y: normalizeNumber(line.y),
      availableWidth: normalizeNumber(line.availableWidth ?? line.width),
      occupiedWidth: normalizeNumber(line.occupiedWidth),
      lineHeight: line.lineHeight
    };
  });
}

function createRenderSignature({
  lines,
  typographySnapshot,
  layout
}) {
  return JSON.stringify({
    typography: typographySnapshot?.signature || "",
    contentHeight: layout.contentHeight || 0,
    complete: layout.complete !== false,
    lines
  });
}

function setTextIfChanged(element, text) {
  if (element.textContent === text) {
    return;
  }

  element.textContent = text;
}

function setStyleIfChanged(element, propertyName, value) {
  if (element.style?.[propertyName] === value) {
    return;
  }

  element.style[propertyName] = value;
}

function toPx(value) {
  return `${normalizeNumber(value)}px`;
}

function toLineHeight(lineHeight, typographySnapshot) {
  if (typeof lineHeight === "string" && lineHeight) {
    return lineHeight;
  }

  if (Number.isFinite(lineHeight)) {
    return `${lineHeight}px`;
  }

  return typographySnapshot?.lineHeight || "normal";
}

function normalizeNumber(value) {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue)) {
    return 0;
  }

  return parsedValue;
}
