import assert from "node:assert/strict";
import test from "node:test";

import {
  extractCanonicalContent
} from "./canonicalContent.js";
import {
  initPreparedTextCache
} from "./preparedTextCache.js";
import {
  createTypographySnapshot
} from "./typographySnapshot.js";
import {
  makeDocument,
  makeElement,
  makePretextAdapter,
  makeTextNode,
  makeWindow
} from "./fixtures/textFlowTestDom.js";

test("prepares once for a stable content and typography signature", () => {
  const pretextAdapter = makePretextAdapter();
  const cache = initPreparedTextCache({
    pretextAdapter
  });
  const input = makePrepareInput();

  const firstEntry = cache.prepare(input);
  const secondEntry = cache.prepare({
    ...input,
    reason: "obstacle-position"
  });

  assert.equal(firstEntry.prepared.text, "Hello");
  assert.equal(secondEntry.prepared, firstEntry.prepared);
  assert.equal(pretextAdapter.getPreparationCount(), 1);
  assert.equal(cache.getSnapshot().preparationCount, 1);
});

test("content mutation invalidates preparation", () => {
  const pretextAdapter = makePretextAdapter();
  const cache = initPreparedTextCache({
    pretextAdapter
  });

  cache.prepare(makePrepareInput({
    text: "One"
  }));
  cache.prepare(makePrepareInput({
    text: "Two",
    reason: "source-mutation"
  }));

  assert.equal(cache.getSnapshot().preparationCount, 2);
  assert.equal(cache.getSnapshot().preparationInvalidationReason, "source-mutation");
});

test("typography mutation invalidates preparation", () => {
  const pretextAdapter = makePretextAdapter();
  const cache = initPreparedTextCache({
    pretextAdapter
  });

  cache.prepare(makePrepareInput({
    fontWeight: "400"
  }));
  cache.prepare(makePrepareInput({
    fontWeight: "700",
    reason: "typography-mutation"
  }));

  assert.equal(cache.getSnapshot().preparationCount, 2);
  assert.equal(cache.getSnapshot().preparationInvalidationReason, "typography-mutation");
});

function makePrepareInput({
  text = "Hello",
  fontWeight = "400",
  reason = "initial"
} = {}) {
  const sourceElement = makeElement({
    children: [
      makeTextNode(text)
    ]
  });
  const typographyElement = makeElement({
    computedStyle: {
      fontWeight
    }
  });

  return {
    containerId: "copy",
    contentSnapshot: extractCanonicalContent({
      sourceElement
    }),
    typographySnapshot: createTypographySnapshot({
      element: typographyElement,
      window: makeWindow(),
      document: makeDocument()
    }),
    reason
  };
}
