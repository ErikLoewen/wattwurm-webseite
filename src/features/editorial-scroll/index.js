import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { initEditorialScrollMotion } from "./scripts/editorialScrollMotion.js";
import { initEditorialFrog } from "./scripts/editorialFrog.js";
import { FROG_HANDOFF_TUNING } from "../frog-handoff/config/frogHandoffTuning.js";

if (typeof document !== "undefined" && import.meta.env?.SSR !== true) {
  import("./editorial-scroll.css");
}

gsap.registerPlugin(ScrollTrigger);

export function initEditorialScroll({
  root,
  windowObject = globalThis.window,
  gsapInstance = gsap
} = {}) {
  const track = root?.querySelector?.("[data-editorial-scroll-track]");
  const viewport = root?.querySelector?.(".editorial-scroll__viewport");
  const motion = initEditorialScrollMotion({
    root,
    track,
    viewport,
    windowObject,
    gsapInstance,
    tuning: FROG_HANDOFF_TUNING
  });
  const frog = initEditorialFrog({
    root,
    track,
    windowObject,
    gsapInstance,
    horizontalState: motion,
    tuning: FROG_HANDOFF_TUNING
  });

  return {
    refresh() {
      frog.prepareRefresh();
      const refreshed = motion.refresh();
      frog.refresh();
      return refreshed;
    },
    destroy() {
      frog.destroy();
      return motion.destroy();
    },
    getHorizontalState: motion.getState,
    getFrogState: frog.getState
  };
}
