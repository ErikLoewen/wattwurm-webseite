export function createSpatialRegistry() {
  const itemsById = new Map();
  const idsByRole = new Map();

  function registerItem(itemDef) {
    const item = normalizeItemDefinition(itemDef);

    if (itemsById.has(item.id)) {
      throw new Error(`Spatial item already exists: ${item.id}`);
    }

    itemsById.set(item.id, item);
    addRolesToIndex(item);

    return cloneItem(item);
  }

  function unregisterItem(id) {
    const item = itemsById.get(id);

    if (!item) {
      return null;
    }

    removeRolesFromIndex(item);
    itemsById.delete(id);

    return cloneItem(item);
  }

  function updateItem(id, patch = {}) {
    const currentItem = itemsById.get(id);

    if (!currentItem) {
      return null;
    }

    const nextItem = normalizeItemPatch(currentItem, patch);

    if (haveRolesChanged(currentItem.roles, nextItem.roles)) {
      removeRolesFromIndex(currentItem);
      addRolesToIndex(nextItem);
    }

    itemsById.set(id, nextItem);

    return cloneItem(nextItem);
  }

  function getItem(id) {
    return itemsById.get(id) || null;
  }

  function getSnapshot(id) {
    const item = itemsById.get(id);

    return item ? cloneItem(item) : null;
  }

  function listItemIds(options = {}) {
    const { role, enabled } = options;

    let ids = role ? Array.from(idsByRole.get(role) || []) : Array.from(itemsById.keys());

    if (typeof enabled === "boolean") {
      ids = ids.filter((id) => {
        return Boolean(itemsById.get(id)?.enabled) === enabled;
      });
    }

    return ids;
  }

  function destroy() {
    itemsById.clear();
    idsByRole.clear();
  }

  return {
    registerItem,
    unregisterItem,
    updateItem,
    getItem,
    getSnapshot,
    listItemIds,
    destroy
  };

  function addRolesToIndex(item) {
    item.roles.forEach((role) => {
      if (!idsByRole.has(role)) {
        idsByRole.set(role, new Set());
      }

      idsByRole.get(role).add(item.id);
    });
  }

  function removeRolesFromIndex(item) {
    item.roles.forEach((role) => {
      const ids = idsByRole.get(role);

      if (!ids) {
        return;
      }

      ids.delete(item.id);

      if (!ids.size) {
        idsByRole.delete(role);
      }
    });
  }
}

function normalizeItemDefinition(itemDef = {}) {
  const id = normalizeId(itemDef.id);
  const roles = normalizeRoles(itemDef.roles);

  return {
    id,
    roles,
    element: itemDef.element || null,
    getRect: normalizeRectReader(itemDef.getRect),
    enabled: itemDef.enabled !== false,
    meta: itemDef.meta ?? null
  };
}

function normalizeItemPatch(currentItem, patch = {}) {
  if ("id" in patch && patch.id !== currentItem.id) {
    throw new Error("Spatial item id cannot be changed.");
  }

  return {
    id: currentItem.id,
    roles: "roles" in patch ? normalizeRoles(patch.roles) : currentItem.roles,
    element: "element" in patch ? patch.element || null : currentItem.element,
    getRect: "getRect" in patch ? normalizeRectReader(patch.getRect) : currentItem.getRect,
    enabled: "enabled" in patch ? patch.enabled !== false : currentItem.enabled,
    meta: "meta" in patch ? patch.meta ?? null : currentItem.meta
  };
}

function normalizeId(id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new TypeError("Spatial item id must be a non-empty string.");
  }

  return id;
}

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) {
    throw new TypeError("Spatial item roles must be an array.");
  }

  const nextRoles = roles
    .filter((role) => {
      return typeof role === "string" && role.trim();
    })
    .filter((role, index, list) => {
      return list.indexOf(role) === index;
    });

  if (!nextRoles.length) {
    throw new TypeError("Spatial item must have at least one role.");
  }

  return nextRoles;
}

function normalizeRectReader(getRect) {
  if (getRect == null) {
    return null;
  }

  if (typeof getRect !== "function") {
    throw new TypeError("Spatial item getRect must be a function.");
  }

  return getRect;
}

function haveRolesChanged(firstRoles, secondRoles) {
  if (firstRoles.length !== secondRoles.length) {
    return true;
  }

  return firstRoles.some((role, index) => {
    return role !== secondRoles[index];
  });
}

function cloneItem(item) {
  return {
    id: item.id,
    roles: [...item.roles],
    element: item.element,
    getRect: item.getRect,
    enabled: item.enabled,
    meta: cloneMeta(item.meta)
  };
}

function cloneMeta(meta) {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
    return meta ?? null;
  }

  return {
    ...meta
  };
}
