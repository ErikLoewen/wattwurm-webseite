export function makeElement({
  tagName = "div",
  attributes = {},
  children = [],
  computedStyle = {},
  lang = "",
  rect = null
} = {}) {
  const element = new FakeElement(tagName);

  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, value);
  });
  element.computedStyle = computedStyle;
  element.lang = lang;
  element.setBoundingClientRect(rect);
  children.forEach((child) => {
    element.append(child);
  });

  return element;
}

export function makeTextNode(text) {
  return {
    nodeType: 3,
    nodeValue: String(text),
    parentNode: null
  };
}

export function makeWindow({
  MutationObserver = null,
  ResizeObserver = null
} = {}) {
  const listeners = new Map();
  const frames = new Map();
  let nextFrameId = 1;

  return {
    MutationObserver,
    ResizeObserver,

    addEventListener(type, listener) {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }

      listeners.get(type).add(listener);
    },

    removeEventListener(type, listener) {
      if (!listeners.has(type)) {
        return;
      }

      if (listener) {
        listeners.get(type).delete(listener);
      } else {
        listeners.delete(type);
      }

      if (!listeners.get(type)?.size) {
        listeners.delete(type);
      }
    },

    dispatchEvent(event = {}) {
      Array.from(listeners.get(event.type) || []).forEach((listener) => {
        listener(event);
      });
    },

    requestAnimationFrame(callback) {
      const frameId = nextFrameId;

      nextFrameId += 1;
      frames.set(frameId, callback);

      return frameId;
    },

    cancelAnimationFrame(frameId) {
      frames.delete(frameId);
    },

    flushAnimationFrames() {
      const callbacks = Array.from(frames.values());

      frames.clear();
      callbacks.forEach((callback) => {
        callback();
      });
    },

    getComputedStyle(element) {
      return {
        fontFamily: "Inter, sans-serif",
        fontSize: "16px",
        fontWeight: "400",
        fontStyle: "normal",
        lineHeight: "20px",
        letterSpacing: "0px",
        whiteSpace: "normal",
        wordBreak: "normal",
        direction: "ltr",
        ...element?.computedStyle
      };
    },

    getListenerCount() {
      return Array.from(listeners.values()).reduce((count, typeListeners) => {
        return count + typeListeners.size;
      }, 0);
    },

    getListenerCountByType(type) {
      return listeners.get(type)?.size || 0;
    },

    getPendingFrameCount() {
      return frames.size;
    }
  };
}

export function makeDocument({
  fonts = null
} = {}) {
  return {
    documentElement: {
      lang: "de"
    },
    fonts,

    createElement(tagName) {
      return makeElement({
        tagName
      });
    }
  };
}

export function makeControllableFonts() {
  let resolver = null;
  let ready = createReadyPromise();

  return {
    get ready() {
      return ready;
    },

    resolveReady() {
      resolver?.();
    },

    resetReady() {
      ready = createReadyPromise();
    }
  };

  function createReadyPromise() {
    return new Promise((resolve) => {
      resolver = resolve;
    });
  }
}

export function makeResizeObserverClass() {
  const observers = [];

  class TestResizeObserver {
    constructor(callback) {
      this.callback = callback;
      this.elements = new Set();
      this.connected = true;
      observers.push(this);
    }

    observe(element) {
      this.elements.add(element);
    }

    unobserve(element) {
      this.elements.delete(element);
    }

    disconnect() {
      this.connected = false;
      this.elements.clear();
    }
  }

  TestResizeObserver.trigger = function trigger(elements = []) {
    observers.forEach((observer) => {
      if (!observer.connected) {
        return;
      }

      const entries = elements.filter((element) => {
        return observer.elements.has(element);
      }).map((element) => {
        return {
          target: element
        };
      });

      if (entries.length) {
        observer.callback(entries);
      }
    });
  };

  TestResizeObserver.getObservedCount = function getObservedCount() {
    return observers.reduce((count, observer) => {
      return count + observer.elements.size;
    }, 0);
  };

  TestResizeObserver.getConnectedCount = function getConnectedCount() {
    return observers.filter((observer) => {
      return observer.connected;
    }).length;
  };

  return TestResizeObserver;
}

export function makeSpatial() {
  const itemsById = new Map();
  const subscribers = new Set();
  const pendingIds = new Set();
  const pendingReasons = new Set();

  return {
    registeredItems: [],
    unregisteredItems: [],
    scheduledUpdates: [],
    registerRuleCalls: [],
    unregisterRuleCalls: [],

    registerItem(itemDef) {
      const spatial = this;

      this.registeredItems.push(itemDef);
      itemsById.set(itemDef.id, itemDef);

      return {
        id: itemDef.id,
        update(patch) {
          const current = itemsById.get(itemDef.id) || itemDef;
          itemsById.set(itemDef.id, {
            ...current,
            ...patch
          });
        },
        unregister() {
          spatial.unregisteredItems.push(itemDef.id);
          itemsById.delete(itemDef.id);
        }
      };
    },

    unregisterItem(id) {
      this.unregisteredItems.push(id);
      itemsById.delete(id);

      return true;
    },

    updateItem(id, patch) {
      const current = itemsById.get(id);

      if (!current) {
        return null;
      }

      const nextItem = {
        ...current,
        ...patch
      };

      itemsById.set(id, nextItem);

      return nextItem;
    },

    registerRule(ruleDef) {
      this.registerRuleCalls.push(ruleDef);

      return {
        id: ruleDef.id,
        unregister() {
          return null;
        }
      };
    },

    unregisterRule(ruleId) {
      this.unregisterRuleCalls.push(ruleId);

      return true;
    },

    scheduleUpdate(options = {}) {
      this.scheduledUpdates.push({
        ids: [...(options.ids || [])],
        reason: options.reason || ""
      });
      (options.ids || []).forEach((id) => {
        pendingIds.add(id);
      });

      if (options.reason) {
        pendingReasons.add(options.reason);
      }

      return {
        ids: [...pendingIds]
      };
    },

    subscribe(listener) {
      subscribers.add(listener);

      return function unsubscribe() {
        subscribers.delete(listener);
      };
    },

    getSnapshot(id) {
      const item = itemsById.get(id);

      if (!item) {
        return null;
      }

      return {
        ...item,
        roles: [...(item.roles || [])],
        meta: item.meta ? {
          ...item.meta
        } : null,
        rect: normalizeTestRect(readItemRect(item))
      };
    },

    emit(event) {
      subscribers.forEach((subscriber) => {
        subscriber(event);
      });
    },

    flushScheduled() {
      const ids = [...pendingIds];
      const reasons = [...pendingReasons];

      pendingIds.clear();
      pendingReasons.clear();

      if (!ids.length) {
        return null;
      }

      const items = ids.map((id) => {
        return this.getSnapshot(id);
      }).filter(Boolean);
      const event = {
        type: "items-updated",
        ids: items.map((item) => {
          return item.id;
        }),
        items,
        reasons
      };

      this.emit(event);

      return event;
    },

    getPendingFlushCount() {
      return pendingIds.size ? 1 : 0;
    },

    getSubscriberCount() {
      return subscribers.size;
    },

    listItemIds() {
      return Array.from(itemsById.keys());
    }
  };
}

export function makePretextAdapter() {
  const calls = [];

  return {
    prepareWithSegments(text, font, options) {
      calls.push({
        text,
        font,
        options
      });

      return {
        text,
        font,
        options
      };
    },

    layoutNextLineRange(prepared, cursor, maxWidth) {
      const text = String(prepared?.text || "");
      const start = Math.max(0, Number(cursor?.graphemeIndex) || 0);

      if (start >= text.length) {
        return null;
      }

      const characterCount = Math.max(1, Math.floor((Number(maxWidth) || 0) / 10));
      const end = Math.min(text.length, start + characterCount);

      return {
        width: Math.min(Number(maxWidth) || 0, (end - start) * 10),
        start: {
          segmentIndex: 0,
          graphemeIndex: start
        },
        end: {
          segmentIndex: 0,
          graphemeIndex: end
        }
      };
    },

    materializeLineRange(prepared, range) {
      const text = String(prepared?.text || "");

      return {
        text: text.slice(range.start.graphemeIndex, range.end.graphemeIndex),
        width: range.width
      };
    },

    getCapabilities() {
      return {
        prepareWithSegments: true,
        layoutNextLineRange: true,
        materializeLineRange: true
      };
    },

    getPreparationCount() {
      return calls.length;
    },

    getCalls() {
      return calls.map((call) => {
        return {
          ...call,
          options: {
            ...call.options
          }
        };
      });
    }
  };
}

class FakeElement {
  constructor(tagName) {
    this.nodeType = 1;
    this.tagName = String(tagName).toUpperCase();
    this.childNodes = [];
    this.children = this.childNodes;
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.style = makeStyle();
    this.classList = makeClassList();
    this.parentNode = null;
    this.computedStyle = {};
    this.lang = "";
    this.textContent = "";
    this.rect = null;
    this.isConnected = true;
  }

  append(child) {
    this.childNodes.push(child);
    child.parentNode = this;
    setConnected(child, this.isConnected);
  }

  setAttribute(name, value) {
    const nextValue = String(value);

    this.attributes.set(name, nextValue);

    if (name.startsWith("data-")) {
      this.dataset[toDatasetKey(name.replace(/^data-/, ""))] = nextValue;
    }
  }

  removeAttribute(name) {
    this.attributes.delete(name);

    if (name.startsWith("data-")) {
      delete this.dataset[toDatasetKey(name.replace(/^data-/, ""))];
    }
  }

  getAttribute(name) {
    return this.attributes.get(name) || "";
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  remove() {
    if (!this.parentNode) {
      return;
    }

    const index = this.parentNode.childNodes.indexOf(this);

    if (index !== -1) {
      this.parentNode.childNodes.splice(index, 1);
    }

    this.parentNode = null;
    setConnected(this, false);
  }

  removeEventListener(type) {
    this.listeners.delete(type);
  }

  setBoundingClientRect(rect) {
    this.rect = normalizeTestRect(rect);
  }

  getBoundingClientRect() {
    return normalizeTestRect(this.rect);
  }

  querySelectorAll(selector) {
    const matches = [];

    this.walkChildren((child) => {
      if (matchesSelector(child, selector)) {
        matches.push(child);
      }
    });

    return matches;
  }

  closest(selector) {
    let element = this;

    while (element) {
      if (matchesSelector(element, selector)) {
        return element;
      }

      element = element.parentNode;
    }

    return null;
  }

  getListenerCount() {
    return this.listeners.size;
  }

  walkChildren(visitor) {
    this.childNodes.forEach((child) => {
      if (child.nodeType !== 1) {
        return;
      }

      visitor(child);
      child.walkChildren(visitor);
    });
  }
}

function setConnected(node, isConnected) {
  if (!node || typeof node !== "object") {
    return;
  }

  node.isConnected = isConnected;

  if (node.nodeType !== 1 || !Array.isArray(node.childNodes)) {
    return;
  }

  node.childNodes.forEach((child) => {
    setConnected(child, isConnected);
  });
}

function readItemRect(item) {
  if (typeof item.getRect === "function") {
    return item.getRect({
      item,
      element: item.element || null
    });
  }

  return item.element?.getBoundingClientRect?.() || null;
}

function normalizeTestRect(rect) {
  if (!rect) {
    return null;
  }

  const left = Number.isFinite(rect.left) ? rect.left : rect.x;
  const top = Number.isFinite(rect.top) ? rect.top : rect.y;
  const width = Number.isFinite(rect.width) ? rect.width : rect.right - left;
  const height = Number.isFinite(rect.height) ? rect.height : rect.bottom - top;

  if (
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return null;
  }

  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height
  };
}

function makeStyle() {
  return {
    setProperty(name, value) {
      this[name] = value;
    },

    getPropertyValue(name) {
      return this[name] || "";
    },

    removeProperty(name) {
      delete this[name];
    }
  };
}

function makeClassList() {
  const classes = new Set();

  return {
    add(...nextClasses) {
      nextClasses.forEach((nextClass) => {
        classes.add(nextClass);
      });
    },

    remove(...nextClasses) {
      nextClasses.forEach((nextClass) => {
        classes.delete(nextClass);
      });
    },

    contains(nextClass) {
      return classes.has(nextClass);
    }
  };
}

function matchesSelector(element, selector) {
  if (!element || element.nodeType !== 1) {
    return false;
  }

  if (selector.startsWith(".")) {
    return element.classList.contains(selector.slice(1));
  }

  if (!selector.startsWith("[data-")) {
    return false;
  }

  const match = selector.match(/^\[data-([a-z-]+)(=['"]([^'"]+)['"])?\]$/);

  if (!match) {
    return false;
  }

  const currentValue = element.dataset[toDatasetKey(match[1])];
  const expectedValue = match[3];

  if (expectedValue === undefined) {
    return currentValue !== undefined;
  }

  return currentValue === expectedValue;
}

function toDatasetKey(attributeName) {
  return attributeName.replace(/-([a-z])/g, (_, char) => {
    return char.toUpperCase();
  });
}
