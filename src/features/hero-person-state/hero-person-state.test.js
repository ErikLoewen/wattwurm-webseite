import assert from "node:assert/strict";
import test from "node:test";

import {
  initSpatial
} from "../../core/spatial/index.js";
import {
  initOverlapHooks
} from "../overlap-hooks/index.js";
import {
  initHeroPersonState
} from "./index.js";

test("init returns a safe API without dependencies", () => {
  const heroPersonState = initHeroPersonState();

  assert.equal(typeof heroPersonState.refresh, "function");
  assert.equal(typeof heroPersonState.getState, "function");
  assert.equal(typeof heroPersonState.destroy, "function");
  assert.equal(heroPersonState.refresh(), null);
  assert.equal(heroPersonState.getState(), null);

  heroPersonState.destroy();
});

test("registers source markers, butt-zone target, and hook", () => {
  const context = makeHeroContext();
  const overlapHooks = makeOverlapHooksSpy();

  initHeroPersonState({
    root: context.root,
    overlapHooks,
    config: makeTestConfig()
  });

  assert.equal(context.image.getAttribute("src"), "fallen.png");
  assert.equal(context.image.dataset.heroPersonState, "fallen");
  assert.equal(context.image.classList.contains("hero-person-state-image"), true);
  assert.equal(
    context.sources.digitalisierung.getAttribute("data-overlap-source"),
    "hero-text-digitalisierung"
  );
  assert.equal(
    context.sources.ampersand.getAttribute("data-overlap-source"),
    "hero-text-ampersand"
  );
  assert.equal(overlapHooks.hooks[0].id, "hero-person-butt");
  assert.equal(overlapHooks.targets[0].id, "hero-person-butt-zone");
  assert.equal(overlapHooks.targets[0].hookId, "hero-person-butt");
  assert.equal(overlapHooks.targets[0].element, context.buttZone);
  assert.deepEqual(overlapHooks.schedules[0], {
    sourceIds: [
      "hero-text-digitalisierung",
      "hero-text-ampersand",
      "hero-text-ki"
    ],
    targetIds: ["hero-person-butt-zone"],
    reason: "hero-person-state"
  });
});

test("enter and leave exchange image while active pairs remain independent", () => {
  const context = makeHeroContext();
  const overlapHooks = makeOverlapHooksSpy();

  initHeroPersonState({
    root: context.root,
    overlapHooks,
    config: makeTestConfig()
  });

  const hook = overlapHooks.hooks[0];

  hook.onEnter(makePayload("one"));
  assert.equal(context.image.getAttribute("src"), "standing.png");
  assert.equal(context.image.dataset.heroPersonState, "standing");

  hook.onEnter(makePayload("two"));
  hook.onLeave(makePayload("one"));
  assert.equal(context.image.getAttribute("src"), "standing.png");

  hook.onLeave(makePayload("two"));
  assert.equal(context.image.getAttribute("src"), "fallen.png");
  assert.equal(context.image.dataset.heroPersonState, "fallen");
});

test("destroy unregisters and removes only feature-created source markers", () => {
  const context = makeHeroContext({
    existingSourceId: "custom-source"
  });
  const overlapHooks = makeOverlapHooksSpy();
  const heroPersonState = initHeroPersonState({
    root: context.root,
    overlapHooks,
    config: makeTestConfig()
  });

  heroPersonState.destroy();
  heroPersonState.destroy();

  assert.deepEqual(overlapHooks.unregisteredHooks, ["hero-person-butt"]);
  assert.deepEqual(overlapHooks.unregisteredTargets, ["hero-person-butt-zone"]);
  assert.equal(context.sources.digitalisierung.hasAttribute("data-overlap-source"), false);
  assert.equal(context.sources.ampersand.hasAttribute("data-overlap-source"), false);
  assert.equal(
    context.sources.ki.getAttribute("data-overlap-source"),
    "custom-source"
  );
  assert.equal(context.image.getAttribute("src"), "initial.png");
  assert.equal(context.image.dataset.heroPersonState, undefined);
  assert.equal(context.image.classList.contains("hero-person-state-image"), false);
});

test("real overlap enter and leave swap the hero person image", () => {
  const spatial = initSpatial();
  const context = makeHeroContext({
    sourceRect: {
      left: 0,
      top: 0,
      width: 20,
      height: 20
    },
    targetRect: {
      left: 10,
      top: 10,
      width: 20,
      height: 20
    }
  });
  const overlapHooks = initOverlapHooks({
    spatial,
    root: context.root
  });
  const heroPersonState = initHeroPersonState({
    root: context.root,
    overlapHooks,
    config: {
      ...makeTestConfig(),
      sourceBindings: [
        {
          selector: ".text-digitalisierung",
          id: "hero-text-digitalisierung"
        }
      ]
    }
  });

  spatial.flush();
  assert.equal(context.image.getAttribute("src"), "standing.png");

  context.sources.digitalisierung.rect = {
    left: 200,
    top: 200,
    width: 20,
    height: 20
  };
  heroPersonState.refresh();
  spatial.flush();

  assert.equal(context.image.getAttribute("src"), "fallen.png");

  heroPersonState.destroy();
  overlapHooks.destroy();
});

function makeTestConfig() {
  return {
    imageSelector: ".hero-person",
    wrapSelector: ".hero-person-wrap",
    targetSelector: ".person-butt-zone",
    targetId: "hero-person-butt-zone",
    hookId: "hero-person-butt",
    standingImageUrl: "standing.png",
    fallenImageUrl: "fallen.png",
    standingTimeline: [
      createTestFrame({
        state: "standing",
        imageUrl: "standing.png"
      })
    ],
    fallenTimeline: [
      createTestFrame({
        state: "fallen",
        imageUrl: "fallen.png"
      })
    ],
    sourceBindings: [
      {
        selector: ".text-digitalisierung",
        id: "hero-text-digitalisierung"
      },
      {
        selector: ".text-ampersand",
        id: "hero-text-ampersand"
      },
      {
        selector: ".text-ki",
        id: "hero-text-ki"
      }
    ]
  };
}

function createTestFrame({
  state,
  imageUrl
}) {
  return {
    state,
    imageUrl,
    durationMs: 0,
    offsetX: "0px",
    offsetY: "0px",
    scaleX: 1,
    scaleY: 1,
    rotate: "0deg",
    transitionDurationMs: 0,
    transitionEasing: "linear"
  };
}

function makePayload(sourceId) {
  return {
    sourceItemId: `overlap-source:${sourceId}`,
    targetItemId: "overlap-target:hero-person-butt-zone"
  };
}

function makeHeroContext({
  existingSourceId = null,
  sourceRect = {
    left: 100,
    top: 100,
    width: 20,
    height: 20
  },
  targetRect = {
    left: 0,
    top: 0,
    width: 20,
    height: 20
  }
} = {}) {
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
  const buttZone = new FakeElement({
    className: "person-butt-zone",
    rect: targetRect
  });
  const digitalisierung = new FakeElement({
    className: "text-digitalisierung",
    rect: sourceRect
  });
  const ampersand = new FakeElement({
    className: "text-ampersand",
    rect: {
      left: 200,
      top: 200,
      width: 20,
      height: 20
    }
  });
  const ki = new FakeElement({
    className: "text-ki",
    rect: {
      left: 240,
      top: 240,
      width: 20,
      height: 20
    },
    attributes: existingSourceId ? {
      "data-overlap-source": existingSourceId
    } : {}
  });
  const root = new FakeElement({
    children: [
      wrap,
      buttZone,
      digitalisierung,
      ampersand,
      ki
    ]
  });

  return {
    root,
    wrap,
    image,
    buttZone,
    sources: {
      digitalisierung,
      ampersand,
      ki
    }
  };
}

function makeOverlapHooksSpy() {
  const spy = {
    hooks: [],
    targets: [],
    schedules: [],
    unregisteredHooks: [],
    unregisteredTargets: [],
    refreshCount: 0,
    registerHook(hookDef) {
      spy.hooks.push(hookDef);

      return function unregisterHook() {
        if (!spy.unregisteredHooks.includes(hookDef.id)) {
          spy.unregisteredHooks.push(hookDef.id);
        }
      };
    },
    registerTarget(targetDef) {
      spy.targets.push(targetDef);

      return {
        id: targetDef.id,
        itemId: `overlap-target:${targetDef.id}`,
        update() {},
        unregister() {
          if (!spy.unregisteredTargets.includes(targetDef.id)) {
            spy.unregisteredTargets.push(targetDef.id);
          }

          return true;
        }
      };
    },
    refresh() {
      spy.refreshCount += 1;
      return {};
    },
    scheduleUpdate(options) {
      spy.schedules.push(options);
      return options;
    }
  };

  return spy;
}

class FakeElement {
  constructor({
    className = "",
    attributes = {},
    children = [],
    rect = {
      left: 0,
      top: 0,
      width: 10,
      height: 10
    }
  } = {}) {
    this.attributes = {};
    this.dataset = {};
    this.children = children;
    this.rect = rect;
    this.style = new FakeStyle();
    this.classList = new FakeClassList(className);
    this.children.forEach((child) => {
      child.parentNode = this;
    });

    if (className) {
      this.attributes.class = className;
    }

    Object.entries(attributes).forEach(([name, value]) => {
      this.setAttribute(name, value);
    });
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  querySelectorAll(selector) {
    const matches = [];

    this.children.forEach((child) => {
      collectMatches(child, selector, matches);
    });

    return matches;
  }

  matches(selector) {
    if (selector.startsWith(".")) {
      return selector.slice(1).split(".").every((className) => {
        return this.classList.contains(className);
      });
    }

    if (selector.startsWith("[") && selector.endsWith("]")) {
      return this.hasAttribute(selector.slice(1, -1));
    }

    return false;
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name)
      ? this.attributes[name]
      : null;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);

    if (name.startsWith("data-")) {
      this.dataset[getDatasetKey(name)] = String(value);
    }
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }

  removeAttribute(name) {
    delete this.attributes[name];

    if (name.startsWith("data-")) {
      delete this.dataset[getDatasetKey(name)];
    }
  }

  getBoundingClientRect() {
    return {
      ...this.rect,
      x: this.rect.left,
      y: this.rect.top,
      right: this.rect.left + this.rect.width,
      bottom: this.rect.top + this.rect.height
    };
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

function collectMatches(element, selector, matches) {
  if (element.matches(selector)) {
    matches.push(element);
  }

  element.children.forEach((child) => {
    collectMatches(child, selector, matches);
  });
}

function getDatasetKey(name) {
  return name.replace(/^data-/, "").replace(/-([a-z])/g, (match, letter) => {
    return letter.toUpperCase();
  });
}
