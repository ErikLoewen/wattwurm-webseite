import {
  HERO_PERSON_STATES
} from "./heroPersonStateConfig.js";

const IMAGE_CLASS = "hero-person-state-image";
const IMAGE_WRAP_CLASS = "hero-person-state-wrap";
const GHOST_IMAGE_CLASS = "hero-person-state-ghost";
const DEFAULT_IMAGE_CROSSFADE_DURATION_MS = 24;
const DEFAULT_IMAGE_CROSSFADE_OPACITY = "0.38";
const STATE_DATA_KEY = "heroPersonState";
const STATE_ATTRIBUTE = "data-hero-person-state";
const MOTION_STYLE_NAMES = [
  "--person-offset-x",
  "--person-offset-y",
  "--person-scale-x",
  "--person-scale-y",
  "--person-rotate",
  "--person-transition-duration",
  "--person-transition-easing"
];

export function initHeroPersonImageState({
  image,
  imageContainer = image?.parentNode || null,
  standingImageUrl,
  fallenImageUrl,
  standingTimeline,
  fallenTimeline,
  preloadImageFn = createDefaultImagePreloader(),
  requestAnimationFrameFn = globalThis.requestAnimationFrame?.bind(globalThis),
  cancelAnimationFrameFn = globalThis.cancelAnimationFrame?.bind(globalThis),
  setTimeoutFn = globalThis.setTimeout?.bind(globalThis),
  clearTimeoutFn = globalThis.clearTimeout?.bind(globalThis)
} = {}) {
  if (!image) {
    return createNoopImageState();
  }

  const initialSrc = readAttribute(image, "src");
  const hadState = hasAttribute(image, STATE_ATTRIBUTE);
  const initialState = readDataState(image);
  const hadImageClass = image.classList?.contains?.(IMAGE_CLASS) === true;
  const initialMotionStyles = readMotionStyles(image);
  const safeStandingTimeline = normalizeTimeline({
    timeline: standingTimeline,
    fallbackImageUrl: standingImageUrl || initialSrc,
    fallbackState: HERO_PERSON_STATES.STANDING
  });
  const safeFallenTimeline = normalizeTimeline({
    timeline: fallenTimeline,
    fallbackImageUrl: fallenImageUrl || initialSrc,
    fallbackState: HERO_PERSON_STATES.FALLEN
  });
  const crossfadeLayer = initCrossfadeLayer({
    image,
    imageContainer,
    requestAnimationFrameFn,
    cancelAnimationFrameFn
  });
  preloadTimelineImages({
    timelines: [
      safeStandingTimeline,
      safeFallenTimeline
    ],
    preloadImageFn
  });

  let state = null;
  let mode = null;
  let timerId = null;
  let runId = 0;
  let isAnimating = false;

  image.classList?.add?.(IMAGE_CLASS);
  setFallen({
    animate: false
  });

  return {
    setStanding,
    setFallen,
    getState,
    destroy
  };

  function setStanding(options = {}) {
    return playTimeline({
      modeName: HERO_PERSON_STATES.STANDING,
      timeline: safeStandingTimeline,
      animate: options.animate !== false
    });
  }

  function setFallen(options = {}) {
    return playTimeline({
      modeName: HERO_PERSON_STATES.FALLEN,
      timeline: safeFallenTimeline,
      animate: options.animate !== false
    });
  }

  function playTimeline({
    modeName,
    timeline,
    animate
  }) {
    const finalFrame = timeline[timeline.length - 1];

    if (!finalFrame) {
      return false;
    }

    if (mode === modeName && !isAnimating) {
      return false;
    }

    mode = modeName;
    runId += 1;
    clearTimer();

    if (!animate || timeline.length === 1 || !setTimeoutFn) {
      isAnimating = false;
      applyFrame(finalFrame, {
        animateImageChange: animate !== false
      });
      return true;
    }

    isAnimating = true;
    playFrameSequence({
      timeline,
      index: 0,
      currentRunId: runId
    });

    return true;
  }

  function playFrameSequence({
    timeline,
    index,
    currentRunId
  }) {
    if (currentRunId !== runId) {
      return;
    }

    const frame = timeline[index];

    if (!frame) {
      isAnimating = false;
      return;
    }

    applyFrame(frame);

    if (index >= timeline.length - 1) {
      isAnimating = false;
      timerId = null;
      return;
    }

    timerId = setTimeoutFn(() => {
      playFrameSequence({
        timeline,
        index: index + 1,
        currentRunId
      });
    }, getFrameDuration(frame));
  }

  function applyFrame(frame, options = {}) {
    if (!frame?.imageUrl) {
      return;
    }

    const previousImageUrl = readAttribute(image, "src");
    const shouldCrossfadeImage = (
      options.animateImageChange !== false &&
      Boolean(previousImageUrl) &&
      previousImageUrl !== frame.imageUrl
    );

    if (shouldCrossfadeImage) {
      crossfadeLayer.capture({
        imageUrl: previousImageUrl,
        motionStyles: readMotionStyles(image)
      });
    } else {
      crossfadeLayer.hideImmediately();
    }

    writeFrameImage(image, frame.imageUrl);
    writeDataState(image, frame.state);
    writeMotionFrame(image, frame);

    if (shouldCrossfadeImage) {
      crossfadeLayer.fadeOut({
        durationMs: getImageTransitionDuration(frame),
        easing: getImageTransitionEasing(frame)
      });
    }

    state = frame.state;
  }

  function getState() {
    return state;
  }

  function destroy() {
    clearTimer();
    crossfadeLayer.destroy();

    if (initialSrc) {
      writeAttribute(image, "src", initialSrc);
    }

    if (hadState) {
      writeDataState(image, initialState);
    } else {
      removeDataState(image);
    }

    restoreMotionStyles(image, initialMotionStyles);

    if (!hadImageClass) {
      image.classList?.remove?.(IMAGE_CLASS);
    }

    state = null;
    mode = null;
    isAnimating = false;
  }

  function clearTimer() {
    if (timerId === null) {
      return;
    }

    clearTimeoutFn?.(timerId);
    timerId = null;
  }
}

function initCrossfadeLayer({
  image,
  imageContainer,
  requestAnimationFrameFn,
  cancelAnimationFrameFn
}) {
  if (!canCreateCrossfadeLayer(image, imageContainer)) {
    return createNoopCrossfadeLayer();
  }

  const ghostImage = image.cloneNode(false);
  const hadWrapClass = imageContainer.classList?.contains?.(IMAGE_WRAP_CLASS) === true;
  let frameRequestId = null;

  imageContainer.classList?.add?.(IMAGE_WRAP_CLASS);
  ghostImage.classList?.add?.(IMAGE_CLASS, GHOST_IMAGE_CLASS);
  ghostImage.removeAttribute?.("id");
  ghostImage.setAttribute?.("aria-hidden", "true");
  ghostImage.setAttribute?.("alt", "");
  writeStyleValue(ghostImage.style, "opacity", "0");
  imageContainer.insertBefore(ghostImage, image.nextSibling || null);

  return {
    capture,
    fadeOut,
    hideImmediately,
    destroy
  };

  function capture({
    imageUrl,
    motionStyles
  }) {
    if (!imageUrl) {
      hideImmediately();
      return;
    }

    cancelScheduledFade();
    writeFrameImage(ghostImage, imageUrl);
    restoreMotionStyles(ghostImage, motionStyles);
    writeStyleValue(ghostImage.style, "transition-property", "none");
    writeStyleValue(ghostImage.style, "transition-duration", "0ms");
    writeStyleValue(ghostImage.style, "transition-timing-function", "linear");
    writeStyleValue(ghostImage.style, "opacity", DEFAULT_IMAGE_CROSSFADE_OPACITY);
  }

  function fadeOut({
    durationMs,
    easing
  }) {
    cancelScheduledFade();

    if (!requestAnimationFrameFn) {
      writeStyleValue(ghostImage.style, "opacity", "0");
      return;
    }

    frameRequestId = requestAnimationFrameFn(() => {
      frameRequestId = null;
      writeStyleValue(ghostImage.style, "transition-property", "opacity");
      writeStyleValue(
        ghostImage.style,
        "transition-duration",
        `${durationMs}ms`
      );
      writeStyleValue(
        ghostImage.style,
        "transition-timing-function",
        easing
      );
      writeStyleValue(ghostImage.style, "opacity", "0");
    });
  }

  function hideImmediately() {
    cancelScheduledFade();
    writeStyleValue(ghostImage.style, "transition-property", "none");
    writeStyleValue(ghostImage.style, "transition-duration", "0ms");
    writeStyleValue(ghostImage.style, "opacity", "0");
  }

  function destroy() {
    cancelScheduledFade();
    ghostImage.remove?.();

    if (!hadWrapClass) {
      imageContainer.classList?.remove?.(IMAGE_WRAP_CLASS);
    }
  }

  function cancelScheduledFade() {
    if (frameRequestId === null) {
      return;
    }

    cancelAnimationFrameFn?.(frameRequestId);
    frameRequestId = null;
  }
}

function normalizeTimeline({
  timeline,
  fallbackImageUrl,
  fallbackState
}) {
  if (Array.isArray(timeline) && timeline.length > 0) {
    return timeline.map((frame) => {
      return {
        state: frame.state || fallbackState,
        imageUrl: frame.imageUrl || fallbackImageUrl,
        durationMs: getFrameDuration(frame),
        offsetX: frame.offsetX || "0px",
        offsetY: frame.offsetY || "0px",
        scaleX: frame.scaleX ?? 1,
        scaleY: frame.scaleY ?? 1,
        rotate: frame.rotate || "0deg",
        transitionDurationMs: frame.transitionDurationMs ?? 0,
        transitionEasing: frame.transitionEasing || "linear",
        imageTransitionDurationMs: frame.imageTransitionDurationMs,
        imageTransitionEasing: frame.imageTransitionEasing || ""
      };
    }).filter((frame) => {
      return Boolean(frame.imageUrl);
    });
  }

  if (!fallbackImageUrl) {
    return [];
  }

  return [{
    state: fallbackState,
    imageUrl: fallbackImageUrl,
    durationMs: 0,
    offsetX: "0px",
    offsetY: "0px",
    scaleX: 1,
    scaleY: 1,
    rotate: "0deg",
    transitionDurationMs: 0,
    transitionEasing: "linear",
    imageTransitionDurationMs: undefined,
    imageTransitionEasing: ""
  }];
}

function writeMotionFrame(element, frame) {
  const style = element?.style;

  if (!style) {
    return;
  }

  writeStyleValue(style, "--person-offset-x", frame.offsetX || "0px");
  writeStyleValue(style, "--person-offset-y", frame.offsetY || "0px");
  writeStyleValue(style, "--person-scale-x", String(frame.scaleX ?? 1));
  writeStyleValue(style, "--person-scale-y", String(frame.scaleY ?? 1));
  writeStyleValue(style, "--person-rotate", frame.rotate || "0deg");
  writeStyleValue(
    style,
    "--person-transition-duration",
    `${frame.transitionDurationMs ?? 0}ms`
  );
  writeStyleValue(
    style,
    "--person-transition-easing",
    frame.transitionEasing || "linear"
  );
}

function getImageTransitionDuration(frame) {
  const explicitDuration = Number(frame?.imageTransitionDurationMs);

  if (Number.isFinite(explicitDuration) && explicitDuration >= 0) {
    return explicitDuration;
  }

  const frameDuration = getFrameDuration(frame);
  const motionDuration = Number(frame?.transitionDurationMs);
  const durationCandidates = [DEFAULT_IMAGE_CROSSFADE_DURATION_MS];

  if (frameDuration > 0) {
    durationCandidates.push(frameDuration);
  }

  if (Number.isFinite(motionDuration) && motionDuration > 0) {
    durationCandidates.push(motionDuration);
  }

  return Math.min(...durationCandidates);
}

function getImageTransitionEasing(frame) {
  if (typeof frame?.imageTransitionEasing === "string" && frame.imageTransitionEasing) {
    return frame.imageTransitionEasing;
  }

  if (typeof frame?.transitionEasing === "string" && frame.transitionEasing) {
    return frame.transitionEasing;
  }

  return "ease-out";
}

function preloadTimelineImages({
  timelines,
  preloadImageFn
}) {
  if (typeof preloadImageFn !== "function") {
    return;
  }

  const imageUrls = new Set();

  timelines.forEach((timeline) => {
    timeline.forEach((frame) => {
      if (frame?.imageUrl) {
        imageUrls.add(frame.imageUrl);
      }
    });
  });

  imageUrls.forEach((imageUrl) => {
    preloadImageFn(imageUrl);
  });
}

function readMotionStyles(element) {
  return MOTION_STYLE_NAMES.map((name) => {
    return {
      name,
      value: readStyleValue(element?.style, name)
    };
  });
}

function restoreMotionStyles(element, entries) {
  const style = element?.style;

  if (!style) {
    return;
  }

  entries.forEach((entry) => {
    if (entry.value === "") {
      removeStyleValue(style, entry.name);
      return;
    }

    writeStyleValue(style, entry.name, entry.value);
  });
}

function readStyleValue(style, name) {
  if (!style) {
    return "";
  }

  if (typeof style.getPropertyValue === "function") {
    return style.getPropertyValue(name) || "";
  }

  return style[name] || "";
}

function writeStyleValue(style, name, value) {
  if (typeof style.setProperty === "function") {
    style.setProperty(name, value);
    return;
  }

  style[name] = value;
}

function removeStyleValue(style, name) {
  if (typeof style.removeProperty === "function") {
    style.removeProperty(name);
    return;
  }

  delete style[name];
}

function getFrameDuration(frame) {
  const duration = Number(frame?.durationMs);

  if (!Number.isFinite(duration) || duration < 0) {
    return 0;
  }

  return duration;
}

function createNoopImageState() {
  return {
    setStanding() {
      return false;
    },
    setFallen() {
      return false;
    },
    getState() {
      return null;
    },
    destroy() {}
  };
}

function readAttribute(element, name) {
  if (typeof element?.getAttribute === "function") {
    return element.getAttribute(name) || "";
  }

  return element?.[name] || "";
}

function writeAttribute(element, name, value) {
  if (typeof element?.setAttribute === "function") {
    element.setAttribute(name, value);
    return;
  }

  element[name] = value;
}

function hasAttribute(element, name) {
  if (typeof element?.hasAttribute === "function") {
    return element.hasAttribute(name);
  }

  return element?.dataset?.[STATE_DATA_KEY] !== undefined;
}

function readDataState(element) {
  return element?.dataset?.[STATE_DATA_KEY] || "";
}

function writeDataState(element, value) {
  if (element?.dataset) {
    element.dataset[STATE_DATA_KEY] = value;
    return;
  }

  writeAttribute(element, STATE_ATTRIBUTE, value);
}

function removeDataState(element) {
  if (element?.dataset) {
    delete element.dataset[STATE_DATA_KEY];
    return;
  }

  element?.removeAttribute?.(STATE_ATTRIBUTE);
}

function writeFrameImage(element, imageUrl) {
  if (readAttribute(element, "src") === imageUrl) {
    return;
  }

  writeAttribute(element, "src", imageUrl);
}

function createDefaultImagePreloader() {
  const ImageConstructor = globalThis.Image;
  const preloadedImages = new Map();

  if (typeof ImageConstructor !== "function") {
    return function preloadImage() {};
  }

  return function preloadImage(imageUrl) {
    if (!imageUrl || preloadedImages.has(imageUrl)) {
      return;
    }

    const preloadImageElement = new ImageConstructor();

    preloadedImages.set(imageUrl, preloadImageElement);
    preloadImageElement.decoding = "async";
    preloadImageElement.src = imageUrl;
    preloadImageElement.decode?.().catch(() => {});
  };
}

function canCreateCrossfadeLayer(image, imageContainer) {
  return Boolean(
    image &&
    imageContainer &&
    typeof image.cloneNode === "function" &&
    typeof imageContainer.insertBefore === "function"
  );
}

function createNoopCrossfadeLayer() {
  return {
    capture() {},
    fadeOut() {},
    hideImmediately() {},
    destroy() {}
  };
}
