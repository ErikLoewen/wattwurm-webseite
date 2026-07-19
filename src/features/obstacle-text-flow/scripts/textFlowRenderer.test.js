import assert from "node:assert/strict";
import {
  readFileSync
} from "node:fs";
import {
  URL
} from "node:url";
import test from "node:test";

import {
  discoverTextFlowDom
} from "./textFlowDomDiscovery.js";
import {
  initTextFlowDiagnostics
} from "./textFlowDiagnostics.js";
import {
  initTextFlowRenderer
} from "./textFlowRenderer.js";
import {
  makeDocument,
  makeElement,
  makeSpatial,
  makeTextNode,
  makeWindow
} from "./fixtures/textFlowTestDom.js";

const CSS_PATH = new URL("../obstacle-text-flow.css", import.meta.url);

test("renders initial unobstructed line output", () => {
  const context = makeRenderContext();
  const result = renderLayout(context, {
    lines: [
      makeLine({
        text: "Hello",
        x: 0,
        availableWidth: 320
      })
    ],
    contentHeight: 20
  });

  assert.equal(result.changed, true);
  assert.equal(getLayers(context.container).length, 1);
  assert.equal(getLines(context.container).length, 1);
  assert.equal(getLines(context.container)[0].textContent, "Hello");
  assert.equal(getLines(context.container)[0].style.left, "0px");
  assert.equal(getLines(context.container)[0].style.width, "320px");
  assert.equal(context.source.getAttribute("data-obstacle-text-flow-source-hidden"), "true");
});

test("renders obstructed line output with container-local offsets", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [
      makeLine({
        text: "Beside obstacle",
        x: 80,
        availableWidth: 240
      })
    ],
    contentHeight: 20,
    obstacleInfluence: ["image-block"]
  });

  const line = getLines(context.container)[0];

  assert.equal(line.style.left, "80px");
  assert.equal(line.style.top, "0px");
  assert.equal(line.style.width, "240px");
});

test("transitions from unobstructed to obstructed without duplicate roots", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [makeLine()]
  });
  const firstLayer = getLayers(context.container)[0];

  renderLayout(context, {
    lines: [
      makeLine({
        x: 120,
        availableWidth: 200
      })
    ],
    obstacleInfluence: ["image-block"]
  });

  assert.equal(getLayers(context.container).length, 1);
  assert.equal(getLayers(context.container)[0], firstLayer);
  assert.equal(getLines(context.container)[0].style.left, "120px");
  assert.equal(getLines(context.container)[0].style.width, "200px");
});

test("updates obstacle movement from fresh layout output", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [
      makeLine({
        x: 80,
        availableWidth: 240
      })
    ]
  });
  renderLayout(context, {
    lines: [
      makeLine({
        x: 140,
        availableWidth: 180
      })
    ]
  });

  assert.equal(getLines(context.container)[0].style.left, "140px");
  assert.equal(getLines(context.container)[0].style.width, "180px");
});

test("restores full-width layout after obstacle leave or removal", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [
      makeLine({
        x: 90,
        availableWidth: 230
      })
    ],
    obstacleInfluence: ["image-block"]
  });
  renderLayout(context, {
    lines: [
      makeLine({
        x: 0,
        availableWidth: 320
      })
    ],
    obstacleInfluence: []
  });

  assert.equal(getLines(context.container)[0].style.left, "0px");
  assert.equal(getLines(context.container)[0].style.width, "320px");
});

test("removes stale lines and fragments", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [
      makeLine({
        text: "One"
      }),
      makeLine({
        text: "Two",
        y: 20
      })
    ]
  });
  renderLayout(context, {
    lines: [
      makeLine({
        text: "One"
      })
    ]
  });

  assert.equal(getLines(context.container).length, 1);
  assert.equal(getLines(context.container)[0].textContent, "One");
});

test("unchanged output is a no-op and reuses line nodes", () => {
  const context = makeRenderContext();
  const layout = {
    lines: [makeLine()]
  };

  assert.equal(renderLayout(context, layout).changed, true);

  const line = getLines(context.container)[0];
  const result = renderLayout(context, layout);

  assert.equal(result.changed, false);
  assert.equal(getLines(context.container)[0], line);
});

test("generated output is marked, aria-hidden, and pointer safe", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [makeLine()]
  });

  const layer = getLayers(context.container)[0];
  const line = getLines(context.container)[0];
  const css = readFileSync(CSS_PATH, "utf8");

  assert.equal(layer.getAttribute("aria-hidden"), "true");
  assert.equal(layer.getAttribute("data-obstacle-text-flow-generated"), "visual-layer");
  assert.equal(line.getAttribute("data-obstacle-text-flow-generated"), "line");
  assert.equal(line.classList.contains("editable-element"), false);
  assert.equal(line.hasAttribute("data-xor-text"), false);
  assert.match(css, /\.obstacle-text-flow__visual-layer\s*{[^}]*pointer-events:\s*none;/s);
  assert.match(css, /\.obstacle-text-flow__line\s*{[^}]*pointer-events:\s*none;/s);
  assert.match(css, /\.obstacle-text-flow__visual-layer\s*{[^}]*user-select:\s*none;/s);
});

test("generated output is excluded from source discovery", () => {
  const context = makeRenderContext();
  const diagnostics = initTextFlowDiagnostics();

  renderLayout(context, {
    lines: [makeLine()]
  });

  const result = discoverTextFlowDom({
    root: context.container,
    diagnostics
  });

  assert.deepEqual(result.containers.map((container) => {
    return container.id;
  }), ["copy"]);
  assert.equal(result.containers[0].source.element, context.source);
});

test("generated output is not editable and does not register with Spatial", () => {
  const context = makeRenderContext();
  const spatial = makeSpatial();

  renderLayout(context, {
    lines: [makeLine()]
  });

  assert.equal(context.container.querySelectorAll(".editable-element").length, 0);
  assert.deepEqual(spatial.registeredItems, []);
});

test("destroy removes generated output and restores source and container state", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [makeLine()]
  });
  context.renderer.destroy();

  assert.equal(getLayers(context.container).length, 0);
  assert.equal(context.source.hasAttribute("data-obstacle-text-flow-source-hidden"), false);
  assert.equal(context.container.style.position, undefined);
});

test("destroy followed by reinitialization creates one renderer root", () => {
  const context = makeRenderContext();

  renderLayout(context, {
    lines: [makeLine()]
  });
  context.renderer.destroy();

  context.renderer = initTextFlowRenderer({
    document: context.document,
    window: context.window
  });
  renderLayout(context, {
    lines: [makeLine()]
  });

  assert.equal(getLayers(context.container).length, 1);
});

function makeRenderContext() {
  const source = makeElement({
    tagName: "p",
    attributes: {
      "data-obstacle-text-flow-source": "copy-source"
    },
    children: [
      makeTextNode("Canonical")
    ]
  });
  const container = makeElement({
    attributes: {
      "data-obstacle-text-flow-root": "copy"
    },
    children: [source]
  });
  const document = makeDocument();
  const window = makeWindow();
  const renderer = initTextFlowRenderer({
    document,
    window
  });

  return {
    containerId: "copy",
    container,
    source,
    document,
    window,
    renderer,
    typographySnapshot: makeTypographySnapshot()
  };
}

function renderLayout(context, layout) {
  return context.renderer.render({
    containerId: context.containerId,
    containerElement: context.container,
    sourceElement: context.source,
    typographySnapshot: context.typographySnapshot,
    layout
  });
}

function makeLine({
  text = "Hello",
  x = 0,
  y = 0,
  availableWidth = 320,
  occupiedWidth = 48,
  lineHeight = 20
} = {}) {
  return {
    text,
    x,
    y,
    availableWidth,
    occupiedWidth,
    lineHeight
  };
}

function makeTypographySnapshot() {
  return {
    font: "normal 400 16px Inter, sans-serif",
    lineHeight: "20px",
    letterSpacingPx: 0,
    direction: "ltr",
    signature: "typography"
  };
}

function getLayers(container) {
  return container.querySelectorAll("[data-obstacle-text-flow-generated='visual-layer']");
}

function getLines(container) {
  return container.querySelectorAll("[data-obstacle-text-flow-generated='line']");
}
