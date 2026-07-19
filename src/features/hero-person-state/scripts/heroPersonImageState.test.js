import assert from "node:assert/strict";
import test from "node:test";

import {
  initHeroPersonImageState
} from "./heroPersonImageState.js";

test("plays standing timeline frames and writes image motion styles", () => {
  const timers = createTimerHarness();
  const image = new FakeElement({
    className: "hero-person",
    attributes: {
      src: "initial.png"
    }
  });
  const imageState = initHeroPersonImageState({
    image,
    standingTimeline: [
      createFrame({
        state: "getup",
        imageUrl: "getup-1.png",
        durationMs: 30,
        offsetX: "4px",
        offsetY: "10px",
        scaleX: 0.94,
        scaleY: 1.08,
        rotate: "8deg",
        transitionDurationMs: 20,
        transitionEasing: "ease-out"
      }),
      createFrame({
        state: "standing",
        imageUrl: "standing.png",
        durationMs: 0,
        offsetX: "0px",
        offsetY: "0px",
        scaleX: 1,
        scaleY: 1,
        rotate: "0deg",
        transitionDurationMs: 40,
        transitionEasing: "ease-out"
      })
    ],
    fallenTimeline: [
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png"
      })
    ],
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn
  });

  assert.equal(image.getAttribute("src"), "fallen.png");
  assert.equal(image.dataset.heroPersonState, "fallen");

  imageState.setStanding();

  assert.equal(image.getAttribute("src"), "getup-1.png");
  assert.equal(image.dataset.heroPersonState, "getup");
  assert.equal(image.style.getPropertyValue("--person-offset-x"), "4px");
  assert.equal(image.style.getPropertyValue("--person-scale-x"), "0.94");
  assert.equal(
    image.style.getPropertyValue("--person-transition-duration"),
    "20ms"
  );

  timers.runNext();

  assert.equal(image.getAttribute("src"), "standing.png");
  assert.equal(imageState.getState(), "standing");
  assert.equal(image.style.getPropertyValue("--person-offset-x"), "0px");
  assert.equal(image.style.getPropertyValue("--person-rotate"), "0deg");

  imageState.destroy();
});

test("destroy restores initial image state and image motion styles", () => {
  const image = new FakeElement({
    className: "hero-person",
    attributes: {
      src: "initial.png",
      "data-hero-person-state": "custom"
    }
  });

  image.style.setProperty("--person-offset-x", "12px");
  image.style.setProperty("--person-scale-y", "0.8");

  const imageState = initHeroPersonImageState({
    image,
    standingTimeline: [
      createFrame({
        state: "standing",
        imageUrl: "standing.png",
        offsetX: "0px",
        scaleY: 1
      })
    ],
    fallenTimeline: [
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png",
        offsetX: "22px",
        scaleY: 1.2
      })
    ]
  });

  assert.equal(image.classList.contains("hero-person-state-image"), true);

  imageState.destroy();

  assert.equal(image.getAttribute("src"), "initial.png");
  assert.equal(image.dataset.heroPersonState, "custom");
  assert.equal(image.classList.contains("hero-person-state-image"), false);
  assert.equal(image.style.getPropertyValue("--person-offset-x"), "12px");
  assert.equal(image.style.getPropertyValue("--person-scale-y"), "0.8");
});

test("animation leaves hitbox wrapper styles untouched", () => {
  const image = new FakeElement({
    className: "hero-person",
    attributes: {
      src: "initial.png"
    }
  });
  const wrapElement = new FakeElement();
  const imageState = initHeroPersonImageState({
    image,
    standingTimeline: [
      createFrame({
        state: "standing",
        imageUrl: "standing.png",
        offsetX: "8px",
        offsetY: "4px",
        scaleX: 0.97,
        scaleY: 1.03,
        rotate: "5deg"
      })
    ],
    fallenTimeline: [
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png",
        offsetX: "14px",
        offsetY: "20px",
        scaleX: 1.02,
        scaleY: 0.98,
        rotate: "-8deg"
      })
    ]
  });

  imageState.setStanding({
    animate: false
  });

  assert.equal(wrapElement.style.getPropertyValue("--person-offset-x"), "");
  assert.equal(wrapElement.style.getPropertyValue("--person-rotate"), "");

  imageState.destroy();
});

test("preloads unique timeline image urls once", () => {
  const preloadedUrls = [];
  const image = new FakeElement({
    className: "hero-person",
    attributes: {
      src: "initial.png"
    }
  });

  initHeroPersonImageState({
    image,
    standingTimeline: [
      createFrame({
        state: "standing",
        imageUrl: "standing.png"
      }),
      createFrame({
        state: "standing",
        imageUrl: "standing.png"
      })
    ],
    fallenTimeline: [
      createFrame({
        state: "falling",
        imageUrl: "falling.png"
      }),
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png"
      }),
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png"
      })
    ],
    preloadImageFn(imageUrl) {
      preloadedUrls.push(imageUrl);
    }
  });

  assert.deepEqual(preloadedUrls, [
    "standing.png",
    "falling.png",
    "fallen.png"
  ]);
});

test("does not rewrite the image src when consecutive frames reuse the same image", () => {
  const timers = createTimerHarness();
  const image = new FakeElement({
    className: "hero-person",
    attributes: {
      src: "initial.png"
    }
  });
  const imageState = initHeroPersonImageState({
    image,
    standingTimeline: [
      createFrame({
        state: "getup",
        imageUrl: "standing.png",
        durationMs: 30,
        scaleX: 0.96,
        scaleY: 1.04
      }),
      createFrame({
        state: "standing",
        imageUrl: "standing.png",
        durationMs: 0,
        scaleX: 1,
        scaleY: 1
      })
    ],
    fallenTimeline: [
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png"
      })
    ],
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn
  });

  imageState.setStanding();

  const srcWriteCountBeforeNextFrame = image.getAttributeWriteCount("src");

  timers.runNext();

  assert.equal(image.getAttribute("src"), "standing.png");
  assert.equal(
    image.getAttributeWriteCount("src"),
    srcWriteCountBeforeNextFrame
  );

  imageState.destroy();
});

test("crossfades the previous image through a ghost layer when frame images change", () => {
  const timers = createTimerHarness();
  const animationFrames = createAnimationFrameHarness();
  const image = new FakeElement({
    className: "hero-person",
    attributes: {
      src: "initial.png"
    }
  });
  const wrap = new FakeElement({
    className: "hero-person-wrap",
    children: [image]
  });
  const imageState = initHeroPersonImageState({
    image,
    imageContainer: wrap,
    standingTimeline: [
      createFrame({
        state: "standing",
        imageUrl: "standing.png",
        durationMs: 40,
        transitionDurationMs: 30,
        transitionEasing: "ease-out"
      })
    ],
    fallenTimeline: [
      createFrame({
        state: "fallen",
        imageUrl: "fallen.png"
      })
    ],
    requestAnimationFrameFn: animationFrames.requestAnimationFrameFn,
    cancelAnimationFrameFn: animationFrames.cancelAnimationFrameFn,
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn
  });

  assert.equal(wrap.children.length, 2);

  imageState.setStanding();

  const ghostImage = wrap.children[1];

  assert.equal(image.getAttribute("src"), "standing.png");
  assert.equal(ghostImage.getAttribute("src"), "fallen.png");
  assert.equal(ghostImage.style.getPropertyValue("opacity"), "0.38");

  animationFrames.runNext();

  assert.equal(ghostImage.style.getPropertyValue("opacity"), "0");
  assert.equal(ghostImage.style.getPropertyValue("transition-duration"), "24ms");
  assert.equal(
    ghostImage.style.getPropertyValue("transition-timing-function"),
    "ease-out"
  );

  imageState.destroy();

  assert.equal(wrap.children.length, 1);
});

function createFrame({
  state,
  imageUrl,
  durationMs = 0,
  offsetX = "0px",
  offsetY = "0px",
  scaleX = 1,
  scaleY = 1,
  rotate = "0deg",
  transitionDurationMs = 0,
  transitionEasing = "linear"
}) {
  return {
    state,
    imageUrl,
    durationMs,
    offsetX,
    offsetY,
    scaleX,
    scaleY,
    rotate,
    transitionDurationMs,
    transitionEasing
  };
}

function createTimerHarness() {
  let nextId = 1;
  const queue = [];

  return {
    setTimeoutFn(callback, delay) {
      const entry = {
        id: nextId += 1,
        callback,
        delay
      };

      queue.push(entry);
      return entry.id;
    },
    clearTimeoutFn(id) {
      const index = queue.findIndex((entry) => {
        return entry.id === id;
      });

      if (index >= 0) {
        queue.splice(index, 1);
      }
    },
    runNext() {
      const entry = queue.shift();

      assert.equal(typeof entry?.callback, "function");
      assert.equal(entry.delay, 30);
      entry.callback();
    }
  };
}

function createAnimationFrameHarness() {
  let nextId = 1;
  const queue = [];

  return {
    requestAnimationFrameFn(callback) {
      const entry = {
        id: nextId += 1,
        callback
      };

      queue.push(entry);
      return entry.id;
    },
    cancelAnimationFrameFn(id) {
      const index = queue.findIndex((entry) => {
        return entry.id === id;
      });

      if (index >= 0) {
        queue.splice(index, 1);
      }
    },
    runNext() {
      const entry = queue.shift();

      assert.equal(typeof entry?.callback, "function");
      entry.callback();
    }
  };
}

class FakeElement {
  constructor({
    className = "",
    attributes = {},
    children = []
  } = {}) {
    this.attributes = {};
    this.attributeWriteCounts = new Map();
    this.dataset = {};
    this.children = [];
    this.parentNode = null;
    this.style = new FakeStyle();
    this.classList = new FakeClassList(className);

    if (className) {
      this.attributes.class = className;
    }

    Object.entries(attributes).forEach(([name, value]) => {
      this.setAttribute(name, value);
    });

    children.forEach((child) => {
      this.appendChild(child);
    });
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name)
      ? this.attributes[name]
      : null;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
    this.attributeWriteCounts.set(
      name,
      (this.attributeWriteCounts.get(name) || 0) + 1
    );

    if (name.startsWith("data-")) {
      this.dataset[getDatasetKey(name)] = String(value);
    }
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }

  getAttributeWriteCount(name) {
    return this.attributeWriteCounts.get(name) || 0;
  }

  removeAttribute(name) {
    delete this.attributes[name];

    if (name.startsWith("data-")) {
      delete this.dataset[getDatasetKey(name)];
    }
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child, beforeChild) {
    child.parentNode = this;

    if (!beforeChild) {
      this.children.push(child);
      return child;
    }

    const index = this.children.indexOf(beforeChild);

    if (index < 0) {
      this.children.push(child);
      return child;
    }

    this.children.splice(index, 0, child);
    return child;
  }

  remove() {
    if (!this.parentNode) {
      return;
    }

    const index = this.parentNode.children.indexOf(this);

    if (index >= 0) {
      this.parentNode.children.splice(index, 1);
    }

    this.parentNode = null;
  }

  cloneNode() {
    return new FakeElement({
      className: this.attributes.class || ""
    });
  }
}

class FakeStyle {
  constructor() {
    this.values = new Map();
  }

  setProperty(name, value) {
    this.values.set(name, String(value));
  }

  getPropertyValue(name) {
    return this.values.get(name) || "";
  }

  removeProperty(name) {
    this.values.delete(name);
  }
}

class FakeClassList {
  constructor(className) {
    this.classes = new Set(className.split(/\s+/).filter(Boolean));
  }

  add(...classNames) {
    classNames.forEach((className) => {
      this.classes.add(className);
    });
  }

  remove(...classNames) {
    classNames.forEach((className) => {
      this.classes.delete(className);
    });
  }

  contains(className) {
    return this.classes.has(className);
  }
}

function getDatasetKey(name) {
  return name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
    return letter.toUpperCase();
  });
}
