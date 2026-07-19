import assert from "node:assert/strict";
import test from "node:test";

import {
  OVERLAP_DIAGNOSTIC_TYPES,
  initOverlapDiagnostics
} from "./overlapDiagnostics.js";
import {
  discoverOverlapDom
} from "./overlapDomDiscovery.js";

test("discovers a valid source", () => {
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics: initOverlapDiagnostics()
  });

  assert.deepEqual(result.sources.map((source) => {
    return source.sourceId;
  }), ["hero-text"]);
  assert.deepEqual(result.targets, []);
});

test("discovers a valid target with default hook ID", () => {
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics: initOverlapDiagnostics()
  });

  assert.deepEqual(result.targets.map((target) => {
    return [target.targetId, target.hookId];
  }), [["hero-hitbox", "hero-hitbox"]]);
});

test("discovers a valid target with explicit hook ID", () => {
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox",
        "data-overlap-hook": "hero-character"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics: initOverlapDiagnostics()
  });

  assert.deepEqual(result.targets.map((target) => {
    return [target.targetId, target.hookId];
  }), [["hero-hitbox", "hero-character"]]);
});

test("invalid source IDs are skipped and diagnosed", () => {
  const diagnostics = initOverlapDiagnostics();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "Hero"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.sources, []);
  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.INVALID_ID,
      field: "sourceId",
      value: "Hero",
      reason: "invalid-syntax"
    }
  ]);
});

test("invalid target IDs are skipped and diagnosed", () => {
  const diagnostics = initOverlapDiagnostics();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-target": "Hero"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.targets, []);
  assert.equal(diagnostics.getSnapshot()[0].field, "targetId");
});

test("invalid hook IDs are skipped and diagnosed", () => {
  const diagnostics = initOverlapDiagnostics();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox",
        "data-overlap-hook": "Hero"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.targets, []);
  assert.equal(diagnostics.getSnapshot()[0].field, "hookId");
});

test("empty overlap attributes are invalid", () => {
  const diagnostics = initOverlapDiagnostics();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": ""
      }
    }),
    makeElement({
      attributes: {
        "data-overlap-target": ""
      }
    })
  ]);

  discoverOverlapDom({
    root,
    diagnostics
  });

  assert.deepEqual(diagnostics.getSnapshot().map((diagnostic) => {
    return [diagnostic.field, diagnostic.reason];
  }), [
    ["sourceId", "empty"],
    ["targetId", "empty"]
  ]);
});

test("duplicate source IDs invalidate all duplicates", () => {
  const diagnostics = initOverlapDiagnostics();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      }
    }),
    makeElement({
      attributes: {
        "data-overlap-source": "hero-text"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.sources, []);
  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_SOURCE_ID,
      id: "hero-text",
      count: 2
    }
  ]);
});

test("duplicate target IDs invalidate all duplicates", () => {
  const diagnostics = initOverlapDiagnostics();
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox"
      }
    }),
    makeElement({
      attributes: {
        "data-overlap-target": "hero-hitbox"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics
  });

  assert.deepEqual(result.targets, []);
  assert.deepEqual(diagnostics.getSnapshot(), [
    {
      type: OVERLAP_DIAGNOSTIC_TYPES.DUPLICATE_TARGET_ID,
      id: "hero-hitbox",
      count: 2
    }
  ]);
});

test("multiple targets may share one hook ID", () => {
  const root = makeRoot([
    makeElement({
      attributes: {
        "data-overlap-target": "hero-head-hitbox",
        "data-overlap-hook": "hero-character"
      }
    }),
    makeElement({
      attributes: {
        "data-overlap-target": "hero-body-hitbox",
        "data-overlap-hook": "hero-character"
      }
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics: initOverlapDiagnostics()
  });

  assert.deepEqual(result.targets.map((target) => {
    return [target.targetId, target.hookId];
  }), [
    ["hero-head-hitbox", "hero-character"],
    ["hero-body-hitbox", "hero-character"]
  ]);
});

test("classes and HTML IDs do not resolve overlap behavior", () => {
  const root = makeRoot([
    makeElement({
      id: "hero-text",
      classNames: ["overlap-source--hero-text"]
    }),
    makeElement({
      id: "hero-hitbox",
      classNames: ["overlap-hook--hero-character"]
    })
  ]);
  const result = discoverOverlapDom({
    root,
    diagnostics: initOverlapDiagnostics()
  });

  assert.deepEqual(result.sources, []);
  assert.deepEqual(result.targets, []);
});

function makeRoot(children = []) {
  return makeElement({
    children
  });
}

function makeElement({
  attributes = {},
  classNames = [],
  children = [],
  id = ""
} = {}) {
  return {
    attributes,
    children,
    classNames,
    id,
    dataset: getDataset(attributes),
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attributes, name);
    },
    getAttribute(name) {
      return this.hasAttribute(name) ? attributes[name] : null;
    },
    matches(selector) {
      return matchesSelector(this, selector);
    },
    querySelectorAll(selector) {
      return getDescendants(this).filter((element) => {
        return element.matches(selector);
      });
    }
  };
}

function getDescendants(element) {
  return element.children.flatMap((child) => {
    return [
      child,
      ...getDescendants(child)
    ];
  });
}

function matchesSelector(element, selector) {
  const attributeName = selector.slice(1, -1);

  return element.hasAttribute(attributeName);
}

function getDataset(attributes) {
  const dataset = {};

  Object.entries(attributes).forEach(([name, value]) => {
    if (!name.startsWith("data-")) {
      return;
    }

    const key = name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
      return letter.toUpperCase();
    });

    dataset[key] = value;
  });

  return dataset;
}
