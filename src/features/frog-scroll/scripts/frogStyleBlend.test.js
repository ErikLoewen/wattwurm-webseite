import assert from "node:assert/strict";
import test from "node:test";

import {
  applyFrogLayerOpacities,
  getFrogLayerOpacities
} from "./frogStyleBlend.js";

test("style blend returns real-only, blended, and sketch-only opacity", () => {
  assert.deepEqual(getFrogLayerOpacities({ blend: 0 }), {
    realOpacity: 1,
    sketchOpacity: 0
  });
  assert.deepEqual(getFrogLayerOpacities({ blend: 0.25 }), {
    realOpacity: 0.75,
    sketchOpacity: 0.25
  });
  assert.deepEqual(getFrogLayerOpacities({ blend: 1 }), {
    realOpacity: 0,
    sketchOpacity: 1
  });
});

test("opacities stay complementary and clamp invalid input", () => {
  [-1, 0, 0.33, 0.5, 1, 2, Number.NaN].forEach((blend) => {
    const result = getFrogLayerOpacities({ blend });
    assert.ok(Math.abs(result.realOpacity + result.sketchOpacity - 1) < 1e-12);
    assert.equal(Object.isFrozen(result), true);
  });
});

test("reverse lookup order returns the same opacity for each blend", () => {
  const blends = [0, 0.2, 0.5, 0.8, 1];
  const forward = new Map(blends.map((blend) => {
    return [blend, getFrogLayerOpacities({ blend })];
  }));

  blends.toReversed().forEach((blend) => {
    assert.deepEqual(getFrogLayerOpacities({ blend }), forward.get(blend));
  });
});

test("DOM application keeps both section-clipped actors opaque", () => {
  const realLayer = { style: createStyleSpy() };
  const sketchLayer = { style: createStyleSpy() };

  assert.equal(applyFrogLayerOpacities({ realLayer, sketchLayer, blend: 0.25 }), true);
  assert.deepEqual(realLayer.style.writes, [["opacity", "1"]]);
  assert.deepEqual(sketchLayer.style.writes, [["opacity", "1"]]);
  assert.equal(applyFrogLayerOpacities(), false);
});

function createStyleSpy() {
  return {
    writes: [],
    setProperty(name, value) {
      this.writes.push([name, value]);
    }
  };
}
