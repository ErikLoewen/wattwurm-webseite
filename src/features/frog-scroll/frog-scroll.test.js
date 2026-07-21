/* global URL */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const HTML_PATH = new URL("../../../index.html", import.meta.url);
const CSS_PATH = new URL("./frog-scroll.css", import.meta.url);
const HOMEPAGE_CSS_PATH = new URL("../../../styles/homepage.css", import.meta.url);
const INDEX_PATH = new URL("./index.js", import.meta.url);

test("production HTML hands the large frog off to the editorial section", async () => {
  const html = await readFile(HTML_PATH, "utf8");
  const main = getMatch(html, /<main class="page" data-frog-scene>([\s\S]*?)<\/main>/);
  const legacyLanding = getMatch(main, /<section class="frog-scroll-section" aria-label="Nächster Abschnitt">([\s\S]*?)<\/section>/);
  const actorIndex = main.indexOf("data-frog-actor");
  const heroEnd = main.indexOf("</section>");
  const landingIndex = main.indexOf("data-frog-landing-section");

  assert.equal(legacyLanding.trim(), "");
  assert.ok(heroEnd < landingIndex);
  assert.ok(landingIndex < actorIndex);
  assert.match(main, /class="editorial-scroll"[^>]*data-frog-landing-section/);
  assert.equal((html.match(/data-frog-scene/g) || []).length, 1);
  assert.equal((html.match(/data-frog-landing-section/g) || []).length, 1);
  assert.equal((html.match(/data-frog-actor/g) || []).length, 2);
  assert.equal((html.match(/frog-scroll__viewport/g) || []).length, 2);
  assert.equal((html.match(/frog-scroll__layer--real/g) || []).length, 1);
  assert.equal((html.match(/frog-scroll__layer--sketch/g) || []).length, 1);
  assert.match(main, /data-frog-actor="real"/);
  assert.match(main, /data-frog-actor="sketch"/);
  assert.match(main, /frog_standing_real\.avif/);
  assert.match(main, /frog_standing_scetch\.avif/);
});

test("frog scaffold contains no forbidden integration markers", async () => {
  const html = await readFile(HTML_PATH, "utf8");
  const actor = getMatch(html, /<div class="frog-scroll" data-frog-actor[\s\S]*?<\/div>\s*<\/div>/);

  assert.doesNotMatch(actor, /editable-element/);
  assert.doesNotMatch(actor, /data-xor-text/);
  assert.doesNotMatch(actor, /data-obstacle-text-flow/);
  assert.doesNotMatch(actor, /data-overlap/);
  assert.doesNotMatch(actor, /data-spatial/);
});

test("feature CSS owns pointer safety, scene geometry, and layer visibility", async () => {
  const css = await readFile(CSS_PATH, "utf8");
  const homepageCss = await readFile(HOMEPAGE_CSS_PATH, "utf8");

  assert.match(css, /\[data-frog-scene\]\s*{[^}]*position:\s*relative;[^}]*overflow:\s*hidden;/s);
  assert.doesNotMatch(css, /\.frog-scroll-section\s*{/);
  assert.match(homepageCss, /\.frog-scroll-section\s*{[^}]*--frog-scroll-section-background:[^;]+;[^}]*height:\s*100vh;/s);
  assert.match(css, /\[data-frog-actor\]\s*{[^}]*position:\s*absolute;[^}]*z-index:\s*var\(--frog-z-index\);[^}]*pointer-events:\s*none;[^}]*user-select:\s*none;[^}]*touch-action:\s*none;/s);
  assert.match(css, /\.frog-scroll__viewport\s*{[^}]*aspect-ratio:\s*1;[^}]*overflow:\s*hidden;/s);
  assert.match(css, /\.frog-scroll__layer\s*{[^}]*object-fit:\s*contain;[^}]*pointer-events:\s*none;/s);
  assert.match(css, /\.frog-scroll__layer--real\s*{[^}]*opacity:\s*1;/s);
  assert.match(css, /\.frog-scroll__layer--sketch\s*{[^}]*opacity:\s*1;/s);
  assert.match(css, /\.frog-scroll-clip\s*{[^}]*height:\s*100vh;[^}]*overflow:\s*hidden;/s);
  assert.match(css, /z-index:\s*var\(--frog-z-index\)/);
  assert.match(css, /--frog-layer-flip-x/);
  assert.match(css, /--frog-layer-flip-y/);
});

test("feature index owns GSAP imports and module-level ScrollTrigger registration", async () => {
  const source = await readFile(INDEX_PATH, "utf8");

  assert.match(source, /import\s+{\s*gsap\s*}\s+from\s+"gsap"/);
  assert.match(source, /import\s+{\s*ScrollTrigger\s*}\s+from\s+"gsap\/ScrollTrigger"/);
  assert.match(source, /import\s+{\s*initFrogScrollFeature\s*}\s+from\s+"\.\/scripts\/frogFeatureController\.js"/);
  assert.match(source, /gsap\.registerPlugin\(ScrollTrigger\)/);
  assert.ok(source.split("\n").length < 80);
  assert.doesNotMatch(source, /frogTimeline\.js|frogLifecycle\.js|preloadFrogAssets\.js/);
  assert.doesNotMatch(source, /addEventListener\(["']scroll/);
  assert.doesNotMatch(source, /addEventListener\(["']resize/);
  assert.doesNotMatch(source, /setTimeout/);
});

function getMatch(value, pattern) {
  const match = value.match(pattern);
  assert.ok(match);
  return match[1] || match[0];
}
