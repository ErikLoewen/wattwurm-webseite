import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { URL } from "node:url";

import { FROG_HANDOFF_TUNING } from "../frog-handoff/config/frogHandoffTuning.js";
import { getLargeFrogScrollEnd } from "./scripts/frogFeatureController.js";

test("large frog completes before horizontal movement by the configured buffer", () => {
  const elements = {
    hero: { getBoundingClientRect: () => ({ height: 900 }) },
    landingSection: { offsetTop: 900 }
  };
  const end = getLargeFrogScrollEnd({ elements, tuning: FROG_HANDOFF_TUNING });
  const largeFrogEnd = Number(end.slice(2));
  const horizontalStart = elements.landingSection.offsetTop +
    FROG_HANDOFF_TUNING.handoff.preHorizontalHoldPx;

  assert.equal(end, "+=964");
  assert.equal(
    horizontalStart - largeFrogEnd,
    FROG_HANDOFF_TUNING.handoff.largeFrogCompletionBufferPx
  );
  assert.ok(largeFrogEnd < horizontalStart);
});

test("large frog endpoint falls back to measured hero height and remains refresh-safe", () => {
  const elements = {
    hero: { getBoundingClientRect: () => ({ height: 720 }) },
    landingSection: {}
  };
  assert.equal(getLargeFrogScrollEnd({ elements }), "+=784");
  elements.hero.getBoundingClientRect = () => ({ height: 800 });
  assert.equal(getLargeFrogScrollEnd({ elements }), "+=864");
});

test("editorial section is the large frog landing handoff target", async () => {
  const html = await readFile(new URL("../../../index.html", import.meta.url), "utf8");
  const landingHooks = html.match(/data-frog-landing-section/g) || [];
  assert.equal(landingHooks.length, 1);
  assert.match(html, /class="editorial-scroll"[^>]*data-frog-landing-section/);
});

test("frog systems contain no global GSAP or ScrollTrigger cleanup", async () => {
  const sources = await Promise.all([
    readFile(new URL("./scripts/frogFeatureController.js", import.meta.url), "utf8"),
    readFile(new URL("./scripts/buildFrogTimeline.js", import.meta.url), "utf8"),
    readFile(new URL("../editorial-scroll/scripts/editorialFrog.js", import.meta.url), "utf8"),
    readFile(new URL("../editorial-scroll/scripts/editorialScrollMotion.js", import.meta.url), "utf8")
  ]);
  const combined = sources.join("\n");

  assert.doesNotMatch(combined, /ScrollTrigger\.getAll/);
  assert.doesNotMatch(combined, /globalTimeline/);
  assert.doesNotMatch(combined, /killTweensOf\s*\(\s*["']\*["']/);
});
