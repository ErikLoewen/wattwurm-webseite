import assert from "node:assert/strict";
import test from "node:test";

import {
  extractCanonicalContent
} from "./canonicalContent.js";
import {
  makeElement,
  makeTextNode
} from "./fixtures/textFlowTestDom.js";

test("extracts plain canonical text", () => {
  const source = makeElement({
    children: [
      makeTextNode("Hello text")
    ]
  });

  assert.equal(extractCanonicalContent({
    sourceElement: source
  }).text, "Hello text");
});

test("preserves explicit line breaks", () => {
  const source = makeElement({
    children: [
      makeTextNode("One"),
      makeElement({
        tagName: "br"
      }),
      makeTextNode("Two")
    ]
  });

  assert.equal(extractCanonicalContent({
    sourceElement: source
  }).text, "One\nTwo");
});

test("represents unsupported markup explicitly", () => {
  const source = makeElement({
    children: [
      makeTextNode("Read "),
      makeElement({
        tagName: "a",
        children: [makeTextNode("more")]
      })
    ]
  });
  const snapshot = extractCanonicalContent({
    sourceElement: source
  });

  assert.equal(snapshot.text, "Read ");
  assert.equal(snapshot.supported, false);
  assert.deepEqual(snapshot.unsupported, [
    {
      tagName: "A",
      reason: "interactive-content"
    }
  ]);
});

test("handles empty text", () => {
  const snapshot = extractCanonicalContent({
    sourceElement: makeElement()
  });

  assert.equal(snapshot.text, "");
  assert.equal(snapshot.empty, true);
  assert.equal(snapshot.supported, true);
});

test("preserves long unbreakable text as canonical input", () => {
  const longWord = "Supercalifragilisticexpialidocious".repeat(8);
  const snapshot = extractCanonicalContent({
    sourceElement: makeElement({
      children: [
        makeTextNode(longWord)
      ]
    })
  });

  assert.equal(snapshot.text, longWord);
  assert.equal(snapshot.supported, true);
});

test("normalizes line endings without flattening whitespace", () => {
  const snapshot = extractCanonicalContent({
    sourceElement: makeElement({
      children: [
        makeTextNode("One\r\n  Two\rThree")
      ]
    })
  });

  assert.equal(snapshot.text, "One\n  Two\nThree");
});

test("ignores generated visual output", () => {
  const source = makeElement({
    children: [
      makeTextNode("Source"),
      makeElement({
        attributes: {
          "data-obstacle-text-flow-generated": "line"
        },
        children: [
          makeTextNode("Generated")
        ]
      })
    ]
  });

  assert.equal(extractCanonicalContent({
    sourceElement: source
  }).text, "Source");
});
