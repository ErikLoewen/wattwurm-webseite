import assert from "node:assert/strict";
import test from "node:test";

import {
  createTypographySnapshot
} from "./typographySnapshot.js";
import {
  makeDocument,
  makeElement,
  makeWindow
} from "./fixtures/textFlowTestDom.js";

test("creates stable signatures for unchanged typography", () => {
  const context = makeTypographyContext();
  const first = createTypographySnapshot(context);
  const second = createTypographySnapshot(context);

  assert.equal(first.signature, second.signature);
  assert.equal(first.font, "normal 400 16px Inter, sans-serif");
});

test("font family invalidates typography signature", () => {
  assert.notEqual(
    makeSnapshot({
      fontFamily: "Inter, sans-serif"
    }).signature,
    makeSnapshot({
      fontFamily: "Georgia, serif"
    }).signature
  );
});

test("font size invalidates typography signature", () => {
  assert.notEqual(
    makeSnapshot({
      fontSize: "16px"
    }).signature,
    makeSnapshot({
      fontSize: "20px"
    }).signature
  );
});

test("font weight invalidates typography signature", () => {
  assert.notEqual(
    makeSnapshot({
      fontWeight: "400"
    }).signature,
    makeSnapshot({
      fontWeight: "700"
    }).signature
  );
});

test("letter spacing is normalized and invalidates typography signature", () => {
  const first = makeSnapshot({
    letterSpacing: "normal"
  });
  const second = makeSnapshot({
    letterSpacing: "2px"
  });

  assert.equal(first.letterSpacingPx, 0);
  assert.equal(second.letterSpacingPx, 2);
  assert.notEqual(first.signature, second.signature);
});

function makeSnapshot(computedStyle = {}) {
  return createTypographySnapshot(makeTypographyContext(computedStyle));
}

function makeTypographyContext(computedStyle = {}) {
  return {
    element: makeElement({
      computedStyle
    }),
    window: makeWindow(),
    document: makeDocument()
  };
}
