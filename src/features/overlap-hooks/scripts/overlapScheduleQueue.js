export function createScheduleQueue() {
  let allItems = false;
  const itemIds = new Set();
  const sourceIds = new Set();
  const targetIds = new Set();
  const reasons = new Set();

  return {
    add,
    clear,
    consume,
    hasItems
  };

  function add(options = {}) {
    const schedulesAllItems = !hasIdOptions(options);
    const hasValidIds = hasAnyIds(options);

    if (!schedulesAllItems && !hasValidIds) {
      return;
    }

    if (options.reason) {
      reasons.add(options.reason);
    }

    if (schedulesAllItems) {
      allItems = true;
      itemIds.clear();
      sourceIds.clear();
      targetIds.clear();
      return;
    }

    if (allItems) {
      return;
    }

    addIds(itemIds, options.itemIds);
    addIds(sourceIds, options.sourceIds);
    addIds(targetIds, options.targetIds);
  }

  function consume() {
    const options = allItems
      ? getAllItemsOptions()
      : getIdOptions();

    clear();

    return options;
  }

  function clear() {
    allItems = false;
    itemIds.clear();
    sourceIds.clear();
    targetIds.clear();
    reasons.clear();
  }

  function hasItems() {
    return (
      allItems ||
      itemIds.size > 0 ||
      sourceIds.size > 0 ||
      targetIds.size > 0
    );
  }

  function getAllItemsOptions() {
    return {
      reason: getReason()
    };
  }

  function getIdOptions() {
    return {
      itemIds: [...itemIds],
      sourceIds: [...sourceIds],
      targetIds: [...targetIds],
      reason: getReason()
    };
  }

  function getReason() {
    if (reasons.size === 1) {
      return [...reasons][0];
    }

    if (reasons.size > 1) {
      return "overlap-hooks";
    }

    return undefined;
  }
}

function hasIdOptions(options = {}) {
  return (
    hasOwn(options, "itemIds") ||
    hasOwn(options, "sourceIds") ||
    hasOwn(options, "targetIds")
  );
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function hasAnyIds(options) {
  return Boolean(
    normalizeIds(options.itemIds).length ||
    normalizeIds(options.sourceIds).length ||
    normalizeIds(options.targetIds).length
  );
}

function addIds(target, ids) {
  normalizeIds(ids).forEach((id) => {
    target.add(id);
  });
}

function normalizeIds(ids) {
  if (typeof ids === "string" && ids.trim()) {
    return [ids];
  }

  if (!Array.isArray(ids)) {
    return [];
  }

  return ids.filter((id) => {
    return typeof id === "string" && id.trim();
  });
}
