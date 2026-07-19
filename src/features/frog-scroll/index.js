import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { initFrogScrollFeature } from "./scripts/frogFeatureController.js";
import { FROG_SCROLL_TUNING } from "./config/frogScrollTuning.js";

if (typeof document !== "undefined" && import.meta.env?.SSR !== true) {
  import("./frog-scroll.css");
}

gsap.registerPlugin(ScrollTrigger);

export function initFrogScroll({
  root,
  windowObject = globalThis.window,
  ImageConstructor = globalThis.Image,
  gsapInstance = gsap,
  ScrollTriggerPlugin = ScrollTrigger,
  assetManifest,
  tuning = FROG_SCROLL_TUNING
} = {}) {
  return initFrogScrollFeature({
    root,
    windowObject,
    ImageConstructor,
    gsapInstance,
    ScrollTriggerPlugin,
    assetManifest,
    tuning
  });
}
