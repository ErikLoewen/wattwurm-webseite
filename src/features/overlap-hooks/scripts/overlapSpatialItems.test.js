import assert from "node:assert/strict";
import test from "node:test";

import {
  initSpatial
} from "../../../core/spatial/index.js";
import {
  OVERLAP_HOOKS_RULE_ID,
  OVERLAP_HITBOX_ROLE,
  OVERLAP_OWNER,
  OVERLAP_SOURCE_ROLE,
  OVERLAP_TARGET_ROLE,
  getOverlapSourceItemId,
  getOverlapTargetItemId,
  initOverlapSpatialItems
} from "./overlapSpatialItems.js";

test("registers one generic overlap rule", () => {
  const spatial = makeSpatialSpy();

  initOverlapSpatialItems({
    spatial
  });

  assert.deepEqual(spatial.rules[0], {
    id: OVERLAP_HOOKS_RULE_ID,
    sourceRole: OVERLAP_SOURCE_ROLE,
    targetRole: OVERLAP_TARGET_ROLE,
    match: "overlap"
  });
});

test("registers deterministic source and target item IDs", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")],
    targets: [makeTargetDescriptor("hero-hitbox")]
  });

  assert.deepEqual(spatial.getItemIds(), [
    "overlap-source:hero-text",
    "overlap-target:hero-hitbox"
  ]);
});

test("registers source role, target role, and owner meta", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")],
    targets: [makeTargetDescriptor("hero-hitbox", {
      hookId: "hero-character"
    })]
  });

  assert.deepEqual(spatial.items.get("overlap-source:hero-text").roles, [
    OVERLAP_SOURCE_ROLE
  ]);
  assert.deepEqual(spatial.items.get("overlap-target:hero-hitbox").roles, [
    OVERLAP_TARGET_ROLE
  ]);
  assert.deepEqual(spatial.items.get("overlap-source:hero-text").meta, {
    owner: OVERLAP_OWNER,
    kind: "source",
    sourceId: "hero-text",
    origin: "dom"
  });
  assert.deepEqual(spatial.items.get("overlap-target:hero-hitbox").meta, {
    owner: OVERLAP_OWNER,
    kind: "target",
    targetId: "hero-hitbox",
    hookId: "hero-character",
    origin: "dom"
  });
});

test("adds hitbox role only when descriptor marks a hitbox", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    targets: [makeTargetDescriptor("hero-hitbox", {
      isHitbox: true
    })]
  });

  assert.deepEqual(spatial.items.get("overlap-target:hero-hitbox").roles, [
    OVERLAP_TARGET_ROLE,
    OVERLAP_HITBOX_ROLE
  ]);
});

test("uses DOM-backed viewport rects", () => {
  const spatial = initSpatial();
  const element = makeElement({
    left: 12,
    top: 24,
    width: 40,
    height: 20
  });
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text", {
      element
    })]
  });
  spatial.flush();

  assert.deepEqual(spatial.getRect("overlap-source:hero-text"), {
    x: 12,
    y: 24,
    left: 12,
    top: 24,
    width: 40,
    height: 20,
    right: 52,
    bottom: 44
  });
});

test("uses the live DOM rect when an editable spatial cache is stale", () => {
  const spatial = initSpatial();
  const element = makeElement({
    left: 12,
    top: 24,
    width: 40,
    height: 20,
    dataset: {
      spatialLocalId: "7"
    }
  });
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatial.registerItem({
    id: "editable:7",
    roles: ["editable-element"],
    getRect() {
      return {
        left: 20,
        top: 30,
        width: 24,
        height: 10
      };
    }
  });
  spatial.scheduleUpdate({
    ids: ["editable:7"]
  });
  spatial.flush();

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text", {
      element
    })]
  });
  spatial.flush();

  assert.deepEqual(spatial.getRect("overlap-source:hero-text"), {
    x: 12,
    y: 24,
    left: 12,
    top: 24,
    width: 40,
    height: 20,
    right: 52,
    bottom: 44
  });
});

test("unchanged refresh does not duplicate registration", () => {
  const spatial = makeSpatialSpy();
  const element = makeElement();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });
  const source = makeSourceDescriptor("hero-text", {
    element
  });

  spatialItems.syncDiscoveredItems({
    sources: [source]
  });
  spatialItems.syncDiscoveredItems({
    sources: [source]
  });

  assert.equal(spatial.registeredItems.length, 1);
});

test("removed DOM items are unregistered", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")]
  });
  spatialItems.syncDiscoveredItems({
    sources: []
  });

  assert.deepEqual(spatial.unregisteredItems, ["overlap-source:hero-text"]);
  assert.deepEqual(spatial.getItemIds(), []);
});

test("scheduleUpdate maps source and target IDs", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")],
    targets: [makeTargetDescriptor("hero-hitbox")]
  });
  spatial.scheduledUpdates.length = 0;

  spatialItems.scheduleUpdate({
    sourceIds: ["hero-text"],
    targetIds: ["hero-hitbox"],
    reason: "manual"
  });

  assert.deepEqual(spatial.scheduledUpdates, [
    {
      ids: [
        "overlap-source:hero-text",
        "overlap-target:hero-hitbox"
      ],
      reason: "manual"
    }
  ]);
});

test("scheduleUpdate with no IDs schedules all owned items", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")],
    targets: [makeTargetDescriptor("hero-hitbox")]
  });
  spatial.scheduledUpdates.length = 0;

  spatialItems.scheduleUpdate();

  assert.deepEqual(spatial.scheduledUpdates, [
    {
      ids: [
        "overlap-source:hero-text",
        "overlap-target:hero-hitbox"
      ],
      reason: OVERLAP_OWNER
    }
  ]);
});

test("scheduleUpdate maps owned item IDs and ignores unknown item IDs", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")]
  });
  spatial.scheduledUpdates.length = 0;

  spatialItems.scheduleUpdate({
    itemIds: [
      "overlap-source:hero-text",
      "other-item"
    ],
    reason: "manual"
  });

  assert.deepEqual(spatial.scheduledUpdates, [
    {
      ids: ["overlap-source:hero-text"],
      reason: "manual"
    }
  ]);
});

test("scheduleUpdate with explicit empty IDs does not schedule all items", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")]
  });
  spatial.scheduledUpdates.length = 0;

  spatialItems.scheduleUpdate({
    sourceIds: ""
  });

  assert.deepEqual(spatial.scheduledUpdates, []);
});

test("external same-element updates map to owned overlap item IDs", () => {
  const spatial = makeSpatialSpy();
  const element = makeElement();
  const otherElement = makeElement();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text", {
      element
    })],
    targets: [makeTargetDescriptor("hero-hitbox", {
      element
    })]
  });

  assert.deepEqual(spatialItems.getOwnedItemIdsForExternalItems([
    {
      id: "editable:hero-text",
      element,
      meta: {
        owner: "editable-elements"
      }
    },
    {
      id: "other-item",
      element: otherElement,
      meta: {
        owner: "other"
      }
    },
    {
      id: "overlap-source:hero-text",
      element,
      meta: {
        owner: OVERLAP_OWNER
      }
    }
  ]), [
    "overlap-source:hero-text",
    "overlap-target:hero-hitbox"
  ]);
});

test("destroy unregisters rule and owned items", () => {
  const spatial = makeSpatialSpy();
  const spatialItems = initOverlapSpatialItems({
    spatial
  });

  spatialItems.syncDiscoveredItems({
    sources: [makeSourceDescriptor("hero-text")],
    targets: [makeTargetDescriptor("hero-hitbox")]
  });
  spatialItems.destroy();

  assert.deepEqual(spatial.unregisteredRules, [OVERLAP_HOOKS_RULE_ID]);
  assert.deepEqual(spatial.unregisteredItems, [
    "overlap-source:hero-text",
    "overlap-target:hero-hitbox"
  ]);
});

test("item ID helpers are deterministic", () => {
  assert.equal(getOverlapSourceItemId("hero-text"), "overlap-source:hero-text");
  assert.equal(getOverlapTargetItemId("hero-hitbox"), "overlap-target:hero-hitbox");
});

function makeSourceDescriptor(sourceId, {
  element = makeElement()
} = {}) {
  return {
    kind: "source",
    sourceId,
    element,
    origin: "dom"
  };
}

function makeTargetDescriptor(targetId, {
  hookId = targetId,
  isHitbox = false,
  element = makeElement()
} = {}) {
  return {
    kind: "target",
    targetId,
    hookId,
    isHitbox,
    element,
    origin: "dom"
  };
}

function makeElement({
  dataset = {},
  left = 1,
  top = 2,
  width = 3,
  height = 4
} = {}) {
  return {
    dataset,
    getBoundingClientRect() {
      return {
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
      };
    }
  };
}

function makeSpatialSpy() {
  const items = new Map();
  const rules = [];
  const registeredItems = [];
  const scheduledUpdates = [];
  const unregisteredItems = [];
  const unregisteredRules = [];

  return {
    items,
    rules,
    registeredItems,
    scheduledUpdates,
    unregisteredItems,
    unregisteredRules,
    registerRule(ruleDef) {
      rules.push(ruleDef);

      return {
        id: ruleDef.id,
        unregister() {
          unregisteredRules.push(ruleDef.id);
        }
      };
    },
    registerItem(itemDef) {
      if (items.has(itemDef.id)) {
        throw new Error(`duplicate item ${itemDef.id}`);
      }

      items.set(itemDef.id, itemDef);
      registeredItems.push(itemDef);

      return {
        id: itemDef.id,
        update(patch) {
          items.set(itemDef.id, {
            ...items.get(itemDef.id),
            ...patch
          });
        },
        unregister() {
          items.delete(itemDef.id);
          unregisteredItems.push(itemDef.id);
        }
      };
    },
    scheduleUpdate(options) {
      scheduledUpdates.push(options);
      return scheduledUpdates.length;
    },
    getItemIds() {
      return [...items.keys()];
    }
  };
}
