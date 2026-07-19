const FIELD_DEFS = [
  ["currentFps", "FPS"],
  ["currentFrameTime", "Frame ms"],
  ["averageFps", "Avg FPS (60)"],
  ["worstFrameTime", "Worst ms (60)"],
  ["flushCount", "Spatial flushes"],
  ["dirtyItemCount", "Dirty items"],
  ["rectReadCount", "Rect reads"],
  ["invalidRectCount", "Invalid rects"],
  ["ruleCheckCount", "Rule checks"],
  ["pairCheckCount", "Pair checks"],
  ["relationEnterCount", "Relation enter"],
  ["relationUpdateCount", "Relation update"],
  ["relationLeaveCount", "Relation leave"]
];

const DETAIL_SUMMARY_DEFS = [
  ["itemCount", "Items"],
  ["enabledItemCount", "Enabled"],
  ["disabledItemCount", "Disabled"]
];

const DETAIL_TEXT_DEFS = [
  ["roleCounts", "Roles"],
  ["lastDirtyIds", "Last dirty ids"],
  ["lastDirtyRoles", "Last dirty roles"],
  ["lastInvalidRectIds", "Last invalid rect ids"],
  ["overlapPairs", "Overlap pairs"],
  ["relationEvents", "Relation events"],
  ["overlapHookPairs", "Overlap hook pairs"],
  ["overlapHookDiagnostics", "Overlap hook diagnostics"],
  ["overlapHookErrors", "Overlap hook errors"],
  ["textFlowDiagnostics", "Text flow diagnostics"]
];

const WARNING_DEFS = [
  ["frameWarning", "Frame warning"],
  ["lastSpikeAt", "Last spike"],
  ["worstSpike120", "Worst spike (120)"],
  ["lastSlowFlush", "Slow flush"],
  ["heavyReason", "Heavy reason"]
];

export function createDebugOverlayElement() {
  const root = document.createElement("aside");
  const framePanel = document.createElement("section");
  const title = document.createElement("div");
  const controls = document.createElement("div");
  const graphCanvas = document.createElement("canvas");
  const stats = document.createElement("dl");
  const fields = {};
  const warningsSection = document.createElement("section");
  const warningsTitle = document.createElement("div");
  const warningsStats = document.createElement("dl");
  const warningFields = {};
  const detailsSection = document.createElement("section");
  const detailsTitle = document.createElement("div");
  const detailsSummary = document.createElement("dl");
  const detailsSummaryFields = {};
  const detailsTextFields = {};
  const legend = document.createElement("ul");
  const controlInputs = {
    showRects: createToggleControl({
      label: "Show spatial rects",
      key: "showRects"
    }),
    showOverlaps: createToggleControl({
      label: "Show overlaps",
      key: "showOverlaps"
    }),
    showOverlapHooks: createToggleControl({
      label: "Show overlap hooks",
      key: "showOverlapHooks"
    }),
    showTextFlow: createToggleControl({
      label: "Show text flow",
      key: "showTextFlow"
    }),
    showLabels: createToggleControl({
      label: "Show labels",
      key: "showLabels"
    })
  };

  root.classList.add("debug-overlay");
  root.dataset.debugOverlay = "true";
  root.hidden = true;
  framePanel.classList.add("debug-overlay-frame-panel");
  framePanel.dataset.debugOverlayFramePanel = "true";
  framePanel.hidden = true;

  title.classList.add("debug-overlay__title");
  title.textContent = "Debug Overlay";
  controls.classList.add("debug-overlay__controls");

  graphCanvas.classList.add("debug-overlay__graph");
  graphCanvas.dataset.debugOverlayGraph = "true";
  graphCanvas.width = 240;
  graphCanvas.height = 56;

  stats.classList.add("debug-overlay__stats");
  warningsSection.classList.add("debug-overlay__warnings");
  warningsTitle.classList.add("debug-overlay__section-title");
  warningsTitle.textContent = "Warnings";
  warningsStats.classList.add("debug-overlay__warnings-stats");
  detailsSection.classList.add("debug-overlay__details");
  detailsTitle.classList.add("debug-overlay__section-title");
  detailsTitle.textContent = "Spatial details";
  detailsSummary.classList.add("debug-overlay__details-stats");
  legend.classList.add("debug-overlay__legend");
  legend.dataset.debugOverlayLegend = "true";

  controls.append(
    controlInputs.showRects.root,
    controlInputs.showOverlaps.root,
    controlInputs.showOverlapHooks.root,
    controlInputs.showTextFlow.root,
    controlInputs.showLabels.root
  );

  FIELD_DEFS.forEach(([key, label]) => {
    const labelElement = document.createElement("dt");
    const valueElement = document.createElement("dd");

    labelElement.classList.add("debug-overlay__label");
    labelElement.textContent = label;

    valueElement.classList.add("debug-overlay__value");
    valueElement.dataset.debugField = key;
    valueElement.textContent = "-";

    fields[key] = valueElement;
    stats.append(labelElement, valueElement);
  });

  WARNING_DEFS.forEach(([key, label]) => {
    const labelElement = document.createElement("dt");
    const valueElement = document.createElement("dd");

    labelElement.classList.add("debug-overlay__label");
    labelElement.textContent = label;

    valueElement.classList.add("debug-overlay__value", "debug-overlay__warning-value");
    valueElement.dataset.debugWarningField = key;
    valueElement.textContent = "none";

    warningFields[key] = valueElement;
    warningsStats.append(labelElement, valueElement);
  });

  DETAIL_SUMMARY_DEFS.forEach(([key, label]) => {
    const labelElement = document.createElement("dt");
    const valueElement = document.createElement("dd");

    labelElement.classList.add("debug-overlay__label");
    labelElement.textContent = label;

    valueElement.classList.add("debug-overlay__value");
    valueElement.dataset.debugDetailField = key;
    valueElement.textContent = "-";

    detailsSummaryFields[key] = valueElement;
    detailsSummary.append(labelElement, valueElement);
  });

  DETAIL_TEXT_DEFS.forEach(([key, label]) => {
    const block = document.createElement("div");
    const labelElement = document.createElement("div");
    const valueElement = document.createElement("pre");

    block.classList.add("debug-overlay__details-block");
    labelElement.classList.add("debug-overlay__details-label");
    labelElement.textContent = label;

    valueElement.classList.add("debug-overlay__details-text");
    valueElement.dataset.debugDetailText = key;
    valueElement.textContent = "none";

    detailsTextFields[key] = valueElement;
    block.append(labelElement, valueElement);
    detailsSection.append(block);
  });

  warningsSection.append(warningsTitle, warningsStats);
  framePanel.append(graphCanvas, stats, warningsSection);

  detailsSection.prepend(detailsSummary);
  detailsSection.prepend(detailsTitle);
  detailsSection.append(legend);

  root.append(title, controls, detailsSection);
  document.body?.append(framePanel);
  document.body?.append(root);

  return {
    root,
    framePanel,
    graphCanvas,
    fields,
    warningFields,
    detailsSummaryFields,
    detailsTextFields,
    legend,
    controlInputs: {
      showRects: controlInputs.showRects.input,
      showOverlaps: controlInputs.showOverlaps.input,
      showOverlapHooks: controlInputs.showOverlapHooks.input,
      showTextFlow: controlInputs.showTextFlow.input,
      showLabels: controlInputs.showLabels.input
    }
  };
}

function createToggleControl({
  label,
  key
}) {
  const root = document.createElement("label");
  const input = document.createElement("input");
  const text = document.createElement("span");

  root.classList.add("debug-overlay__control");
  root.dataset.debugOverlayControl = key;

  input.type = "checkbox";
  input.checked = false;
  input.dataset.debugOverlayToggle = key;

  text.textContent = label;

  root.append(input, text);

  return {
    root,
    input
  };
}
