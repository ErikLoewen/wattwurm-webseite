import assert from "node:assert/strict";
import test from "node:test";

import {
  discoverTextFlowDom
} from "./textFlowDomDiscovery.js";
import {
  initTextFlowDiagnostics
} from "./textFlowDiagnostics.js";
import {
  makeElement
} from "./fixtures/textFlowTestDom.js";

test("discovers valid containers, canonical sources, and obstacles", () => {
  const diagnostics = initTextFlowDiagnostics();
  const source = makeElement({
    tagName: "p",
    attributes: {
      "data-obstacle-text-flow-source": "body-copy"
    }
  });
  const container = makeElement({
    attributes: {
      "data-obstacle-text-flow-root": "article-copy",
      "data-obstacle-text-flow-group": "hero-group",
      "data-obstacle-text-flow-safety": "12"
    },
    children: [source]
  });
  const obstacle = makeElement({
    attributes: {
      "data-obstacle-text-flow-obstacle": "image-block",
      "data-obstacle-text-flow-group": "hero-group"
    }
  });
  const root = makeElement({
    children: [container, obstacle]
  });
  const result = discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.containers.map((item) => {
    return item.id;
  }), ["article-copy"]);
  assert.equal(result.containers[0].source.id, "body-copy");
  assert.equal(result.containers[0].groupId, "hero-group");
  assert.equal(result.containers[0].safetyDistance, 12);
  assert.deepEqual(result.obstacles.map((item) => {
    return item.id;
  }), ["image-block"]);
  assert.deepEqual(diagnostics.getSnapshot().warnings, []);
});

test("skips invalid declarations and reports diagnostics", () => {
  const diagnostics = initTextFlowDiagnostics();
  const root = makeElement({
    children: [
      makeElement({
        attributes: {
          "data-obstacle-text-flow-root": "Bad Id"
        }
      }),
      makeElement({
        attributes: {
          "data-obstacle-text-flow-obstacle": ""
        }
      })
    ]
  });
  const result = discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.containers, []);
  assert.deepEqual(result.obstacles, []);
  assert.deepEqual(diagnostics.getSnapshot().warnings.map((warning) => {
    return warning.type;
  }), ["invalid-declaration", "invalid-declaration"]);
});

test("skips duplicate stable IDs", () => {
  const diagnostics = initTextFlowDiagnostics();
  const firstSource = makeElement({
    attributes: {
      "data-obstacle-text-flow-source": "first-source"
    }
  });
  const secondSource = makeElement({
    attributes: {
      "data-obstacle-text-flow-source": "second-source"
    }
  });
  const root = makeElement({
    children: [
      makeElement({
        attributes: {
          "data-obstacle-text-flow-root": "copy"
        },
        children: [firstSource]
      }),
      makeElement({
        attributes: {
          "data-obstacle-text-flow-root": "copy"
        },
        children: [secondSource]
      })
    ]
  });
  const result = discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.containers.map((item) => {
    return item.id;
  }), ["copy"]);
  assert.deepEqual(diagnostics.getSnapshot().warnings.map((warning) => {
    return warning.type;
  }), ["duplicate-id"]);
});

test("does not rediscover generated output as source content", () => {
  const diagnostics = initTextFlowDiagnostics();
  const generatedSource = makeElement({
    attributes: {
      "data-obstacle-text-flow-source": "generated-copy",
      "data-obstacle-text-flow-generated": "line"
    }
  });
  const container = makeElement({
    attributes: {
      "data-obstacle-text-flow-root": "copy"
    },
    children: [generatedSource]
  });
  const result = discoverTextFlowDom({
    root: makeElement({
      children: [container]
    }),
    diagnostics
  });

  assert.deepEqual(result.containers, []);
  assert.deepEqual(diagnostics.getSnapshot().warnings.map((warning) => {
    return warning.type;
  }), ["generated-declaration-ignored", "missing-source"]);
});

test("container without a canonical source fails safely", () => {
  const diagnostics = initTextFlowDiagnostics();
  const result = discoverTextFlowDom({
    root: makeElement({
      children: [
        makeElement({
          attributes: {
            "data-obstacle-text-flow-root": "copy"
          }
        })
      ]
    }),
    diagnostics
  });

  assert.deepEqual(result.containers, []);
  assert.deepEqual(diagnostics.getSnapshot().warnings.map((warning) => {
    return warning.type;
  }), ["missing-source"]);
});

test("reports malformed and negative safety distance without dropping declarations", () => {
  const diagnostics = initTextFlowDiagnostics();
  const root = makeElement({
    children: [
      makeContainer({
        id: "copy",
        safetyDistance: "large"
      }),
      makeObstacle({
        id: "hero",
        safetyDistance: "-8"
      })
    ]
  });
  const result = discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.equal(result.containers[0].safetyDistance, 0);
  assert.equal(result.obstacles[0].safetyDistance, 0);
  assert.deepEqual(diagnostics.getSnapshot().warnings.map((warning) => {
    return [warning.type, warning.reason];
  }), [
    ["invalid-safety-distance", "not-a-number"],
    ["invalid-safety-distance", "negative-value"]
  ]);
});

test("reports unknown groups and unmatched obstacles", () => {
  const diagnostics = initTextFlowDiagnostics();
  const root = makeElement({
    children: [
      makeContainer({
        id: "copy",
        groupId: "article"
      }),
      makeObstacle({
        id: "hero",
        groupId: "aside"
      })
    ]
  });

  discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.deepEqual(diagnostics.getSnapshot().warnings.map((warning) => {
    return warning.type;
  }), [
    "unknown-group-reference",
    "unknown-group-reference",
    "unmatched-obstacle"
  ]);
});

test("disabled containers and obstacles are not registered", () => {
  const diagnostics = initTextFlowDiagnostics();
  const root = makeElement({
    children: [
      makeContainer({
        id: "copy",
        disabled: true
      }),
      makeObstacle({
        id: "hero",
        disabled: true
      })
    ]
  });
  const result = discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.containers, []);
  assert.deepEqual(result.obstacles, []);
  assert.deepEqual(diagnostics.getSnapshot().warnings, []);
});

test("ignores editor, debug, font-control, and XOR UI without text-flow declarations", () => {
  const diagnostics = initTextFlowDiagnostics();
  const root = makeElement({
    children: [
      makeElement({
        attributes: {
          "data-selection-box": "true"
        }
      }),
      makeElement({
        attributes: {
          "data-resize-handle": "se"
        }
      }),
      makeElement({
        attributes: {
          "data-font-controls": "true"
        }
      }),
      makeElement({
        attributes: {
          "data-debug-overlay": "true"
        }
      }),
      makeElement({
        tagName: "canvas",
        attributes: {
          "data-xor-rendering-canvas": "true"
        }
      })
    ]
  });
  const result = discoverTextFlowDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.containers, []);
  assert.deepEqual(result.obstacles, []);
  assert.deepEqual(diagnostics.getSnapshot().warnings, []);
});

function makeContainer({
  id,
  groupId = "",
  safetyDistance = "",
  disabled = false
}) {
  const attributes = {
    "data-obstacle-text-flow-root": id
  };

  if (groupId) {
    attributes["data-obstacle-text-flow-group"] = groupId;
  }

  if (safetyDistance !== "") {
    attributes["data-obstacle-text-flow-safety"] = safetyDistance;
  }

  if (disabled) {
    attributes["data-obstacle-text-flow-disabled"] = "true";
  }

  return makeElement({
    attributes,
    children: [
      makeElement({
        attributes: {
          "data-obstacle-text-flow-source": `${id}-source`
        }
      })
    ]
  });
}

function makeObstacle({
  id,
  groupId = "",
  safetyDistance = "",
  disabled = false
}) {
  const attributes = {
    "data-obstacle-text-flow-obstacle": id
  };

  if (groupId) {
    attributes["data-obstacle-text-flow-group"] = groupId;
  }

  if (safetyDistance !== "") {
    attributes["data-obstacle-text-flow-safety"] = safetyDistance;
  }

  if (disabled) {
    attributes["data-obstacle-text-flow-disabled"] = "true";
  }

  return makeElement({
    attributes
  });
}
