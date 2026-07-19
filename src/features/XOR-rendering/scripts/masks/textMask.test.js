import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCanvasTextStyle,
  getTextMaskPadding
} from "./textMask.js";

test("text mask padding keeps a safe minimum", () => {
  assert.equal(getTextMaskPadding({
    fontSize: "11px"
  }), 8);
});

test("text mask padding grows with font size", () => {
  assert.equal(getTextMaskPadding({
    fontSize: "100px"
  }), 14);
});

test("text mask padding clamps very large text", () => {
  assert.equal(getTextMaskPadding({
    fontSize: "800px"
  }), 64);
});

test("text mask padding falls back for invalid font size", () => {
  assert.equal(getTextMaskPadding({
    fontSize: ""
  }), 8);
});

test("canvas text style keeps letter spacing and related text settings", () => {
  const context = {
    font: "",
    letterSpacing: "",
    fontKerning: "",
    fontStretch: "",
    wordSpacing: "",
    textRendering: ""
  };

  applyCanvasTextStyle(context, {
    fontStyle: "italic",
    fontWeight: "900",
    fontSize: "244px",
    fontFamily: 'Fraunces, Georgia, "Times New Roman", serif',
    letterSpacing: "-4.88px",
    fontKerning: "auto",
    fontStretch: "100%",
    wordSpacing: "2px",
    textRendering: "optimizeLegibility"
  });

  assert.equal(
    context.font,
    'italic 900 244px Fraunces, Georgia, "Times New Roman", serif'
  );
  assert.equal(context.letterSpacing, "-4.88px");
  assert.equal(context.fontKerning, "auto");
  assert.equal(context.fontStretch, "normal");
  assert.equal(context.wordSpacing, "2px");
  assert.equal(context.textRendering, "optimizeLegibility");
});
