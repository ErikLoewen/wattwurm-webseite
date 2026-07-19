import assert from "node:assert/strict";
import test from "node:test";

import { initFrogAssetPreloader } from "./preloadFrogAssets.js";

test("preloads six unique assets with async decoding and one src assignment", async () => {
  const ImageConstructor = createImageConstructor({ decode: "resolve" });
  const urls = ["a", "b", "c", "d", "e", "f", "a"];
  const preloader = initFrogAssetPreloader({ assetUrls: urls, ImageConstructor });

  assert.equal(preloader.start(), true);
  assert.equal(preloader.start(), false);
  await flushPromises();

  assert.equal(ImageConstructor.instances.length, 6);
  ImageConstructor.instances.forEach((image) => {
    assert.equal(image.decoding, "async");
    assert.equal(image.srcWrites, 1);
    assert.equal(image.decodeCalls, 1);
  });
  assert.deepEqual(new Set(Object.values(preloader.getStatus())), new Set(["loaded"]));
});

test("decode rejection can be followed by load success", async () => {
  const ImageConstructor = createImageConstructor({ decode: "reject" });
  const preloader = initFrogAssetPreloader({ assetUrls: ["frog"], ImageConstructor });

  preloader.start();
  await flushPromises();
  assert.equal(preloader.getStatus().frog, "pending");
  ImageConstructor.instances[0].emit("load");
  assert.equal(preloader.getStatus().frog, "loaded");
});

test("error records failure and missing decode uses load events", () => {
  const failures = [];
  const ImageConstructor = createImageConstructor({ decode: "missing" });
  const preloader = initFrogAssetPreloader({
    assetUrls: ["good", "bad"],
    ImageConstructor,
    onFailure(url) {
      failures.push(url);
    }
  });

  preloader.start();
  ImageConstructor.instances[0].emit("load");
  ImageConstructor.instances[1].emit("error");

  assert.deepEqual(preloader.getStatus(), { good: "loaded", bad: "failed" });
  assert.deepEqual(failures, ["bad"]);
});

test("destroy removes listeners and makes late completion inert", async () => {
  const failures = [];
  const ImageConstructor = createImageConstructor({ decode: "reject" });
  const preloader = initFrogAssetPreloader({
    assetUrls: ["frog"],
    ImageConstructor,
    onFailure(url) {
      failures.push(url);
    }
  });

  preloader.start();
  const image = ImageConstructor.instances[0];
  preloader.destroy();
  preloader.destroy();
  image.emit("error");
  await flushPromises();

  assert.equal(image.listenerCount(), 0);
  assert.equal(preloader.getStatus().frog, "pending");
  assert.deepEqual(failures, []);
});

test("constructor and source assignment failures are contained", () => {
  const failures = [];
  class ThrowingConstructor {
    constructor() {
      throw new Error("constructor");
    }
  }
  const constructorPreloader = initFrogAssetPreloader({
    assetUrls: ["constructor"],
    ImageConstructor: ThrowingConstructor,
    onFailure(url) {
      failures.push(url);
    }
  });
  constructorPreloader.start();
  assert.equal(constructorPreloader.getStatus().constructor, "failed");

  class ThrowingSource extends EventImage {
    static instances = [];

    set src(value) {
      this.source = value;
      throw new Error("source");
    }
  }
  const sourcePreloader = initFrogAssetPreloader({
    assetUrls: ["source"],
    ImageConstructor: ThrowingSource,
    onFailure(url) {
      failures.push(url);
    }
  });
  sourcePreloader.start();
  assert.equal(sourcePreloader.getStatus().source, "failed");
  assert.deepEqual(failures, ["constructor", "source"]);
});

test("synchronous decode failure still allows load success", () => {
  class ThrowingDecode extends EventImage {
    static instances = [];

    decode() {
      throw new Error("decode");
    }
  }
  const preloader = initFrogAssetPreloader({
    assetUrls: ["frog"],
    ImageConstructor: ThrowingDecode
  });
  preloader.start();
  assert.equal(preloader.getStatus().frog, "pending");
  ThrowingDecode.instances[0].emit("load");
  assert.equal(preloader.getStatus().frog, "loaded");
});

function createImageConstructor({ decode }) {
  class FakeImage {
    static instances = [];

    constructor() {
      this.listeners = new Map();
      this.srcWrites = 0;
      this.decodeCalls = 0;
      FakeImage.instances.push(this);
      if (decode === "missing") {
        this.decode = undefined;
      }
    }

    set src(value) {
      this.source = value;
      this.srcWrites += 1;
    }

    get src() {
      return this.source;
    }

    decode() {
      this.decodeCalls += 1;
      return decode === "resolve" ? Promise.resolve() : Promise.reject(new Error("decode"));
    }

    addEventListener(name, listener) {
      this.listeners.set(name, listener);
    }

    removeEventListener(name, listener) {
      if (this.listeners.get(name) === listener) {
        this.listeners.delete(name);
      }
    }

    emit(name) {
      this.listeners.get(name)?.();
    }

    listenerCount() {
      return this.listeners.size;
    }
  }

  return FakeImage;
}

async function flushPromises() {
  await Promise.resolve();
  await Promise.resolve();
}

class EventImage {
  static instances = [];

  constructor() {
    this.listeners = new Map();
    this.constructor.instances.push(this);
  }

  set src(value) {
    this.source = value;
  }

  addEventListener(name, listener) {
    this.listeners.set(name, listener);
  }

  removeEventListener(name, listener) {
    if (this.listeners.get(name) === listener) {
      this.listeners.delete(name);
    }
  }

  emit(name) {
    this.listeners.get(name)?.();
  }
}
