import { getOverlapRect } from "./rectUtils.js";

const MATCH_OVERLAP = "overlap";

export function createInteractionRules({
  emit,
  getSnapshotById,
  listItemIds,
  metrics
}) {
  const rulesById = new Map();
  const ruleIdsByRole = new Map();
  const relationsByRuleId = new Map();

  function registerRule(ruleDef) {
    const rule = normalizeRuleDefinition(ruleDef);

    if (rulesById.has(rule.id)) {
      throw new Error(`Spatial rule already exists: ${rule.id}`);
    }

    rulesById.set(rule.id, rule);
    relationsByRuleId.set(rule.id, new Map());
    addRuleToRoleIndex(ruleIdsByRole, rule);

    return cloneRule(rule);
  }

  function updateRule(id, patch = {}) {
    const currentRule = rulesById.get(id);

    if (!currentRule) {
      return null;
    }

    const nextRule = normalizeRulePatch(currentRule, patch);

    if (haveRuleRolesChanged(currentRule, nextRule)) {
      removeRuleFromRoleIndex(ruleIdsByRole, currentRule);
      addRuleToRoleIndex(ruleIdsByRole, nextRule);
    }

    if (shouldClearRuleRelations(currentRule, nextRule)) {
      clearRuleRelations(id);
    }

    rulesById.set(id, nextRule);

    return cloneRule(nextRule);
  }

  function unregisterRule(id) {
    const rule = rulesById.get(id);

    if (!rule) {
      return false;
    }

    clearRuleRelations(id);
    removeRuleFromRoleIndex(ruleIdsByRole, rule);
    rulesById.delete(id);
    relationsByRuleId.delete(id);

    return true;
  }

  function handleItemsUpdated({
    ids = [],
    items = [],
    updateAll = false
  } = {}) {
    const changedIds = updateAll ? null : new Set(normalizeIds(ids));

    if (!updateAll && changedIds.size === 0) {
      return;
    }

    const changedItems = normalizeItems(items);

    if (!updateAll && changedItems.length === 0) {
      return;
    }

    const itemCache = new Map(changedItems.map((item) => {
      return [item.id, item];
    }));
    const activeIdsByRoleCache = new Map();
    const targetRuleIds = updateAll
      ? Array.from(rulesById.keys())
      : getAffectedRuleIds(changedItems);

    targetRuleIds.forEach((ruleId) => {
      const rule = rulesById.get(ruleId);

      if (!rule || !rule.enabled) {
        return;
      }

      metrics?.recordRuleCheck?.();
      reconcileRule(rule, {
        changedIds,
        getCachedItem,
        getActiveIdsByRole,
        metrics
      });
    });

    function getCachedItem(id) {
      if (itemCache.has(id)) {
        return itemCache.get(id);
      }

      const item = getSnapshotById(id);

      itemCache.set(id, item);

      return item;
    }

    function getActiveIdsByRole(role) {
      if (!activeIdsByRoleCache.has(role)) {
        activeIdsByRoleCache.set(role, listItemIds({
          role,
          enabled: true
        }));
      }

      return activeIdsByRoleCache.get(role);
    }
  }

  function clearItemRelations(id) {
    relationsByRuleId.forEach((relationsByPair) => {
      Array.from(relationsByPair.values()).forEach((relation) => {
        if (relation.sourceId !== id && relation.targetId !== id) {
          return;
        }

        relationsByPair.delete(makePairKey(relation.sourceId, relation.targetId));
        emitRelation(emit, {
          metrics,
          relation,
          type: "relation-leave"
        });
      });
    });
  }

  function clearRuleRelations(ruleId) {
    const relationsByPair = relationsByRuleId.get(ruleId);

    if (!relationsByPair) {
      return;
    }

    Array.from(relationsByPair.values()).forEach((relation) => {
      emitRelation(emit, {
        metrics,
        relation,
        type: "relation-leave"
      });
    });

    relationsByPair.clear();
  }

  function destroy() {
    rulesById.clear();
    ruleIdsByRole.clear();
    relationsByRuleId.clear();
  }

  return {
    registerRule,
    updateRule,
    unregisterRule,
    handleItemsUpdated,
    clearItemRelations,
    destroy
  };

  function getAffectedRuleIds(changedItems) {
    const ruleIds = new Set();

    changedItems.forEach((item) => {
      item.roles.forEach((role) => {
        const nextRuleIds = ruleIdsByRole.get(role);

        if (!nextRuleIds) {
          return;
        }

        nextRuleIds.forEach((ruleId) => {
          ruleIds.add(ruleId);
        });
      });
    });

    return [...ruleIds];
  }

  function reconcileRule(rule, {
    changedIds,
    getCachedItem,
    getActiveIdsByRole,
    metrics
  }) {
    const relationsByPair = relationsByRuleId.get(rule.id);
    const sourceIds = getActiveIdsByRole(rule.sourceRole);
    const targetIds = getActiveIdsByRole(rule.targetRole);

    if (!sourceIds.length || !targetIds.length) {
      return;
    }

    if (!changedIds) {
      syncAllPairs({
        emit,
        metrics,
        rule,
        relationsByPair,
        sourceIds,
        targetIds,
        getCachedItem
      });
      return;
    }

    syncChangedPairs({
      emit,
      metrics,
      rule,
      relationsByPair,
      sourceIds,
      targetIds,
      changedIds,
      getCachedItem
    });
  }
}

function normalizeRuleDefinition(ruleDef = {}) {
  return {
    id: normalizeId(ruleDef.id),
    sourceRole: normalizeRole(ruleDef.sourceRole, "source"),
    targetRole: normalizeRole(ruleDef.targetRole, "target"),
    match: normalizeMatch(ruleDef.match),
    enabled: ruleDef.enabled !== false,
    sourceFilter: normalizeFilter(ruleDef.sourceFilter, "source"),
    targetFilter: normalizeFilter(ruleDef.targetFilter, "target")
  };
}

function normalizeRulePatch(currentRule, patch = {}) {
  if ("id" in patch && patch.id !== currentRule.id) {
    throw new Error("Spatial rule id cannot be changed.");
  }

  return {
    id: currentRule.id,
    sourceRole: "sourceRole" in patch
      ? normalizeRole(patch.sourceRole, "source")
      : currentRule.sourceRole,
    targetRole: "targetRole" in patch
      ? normalizeRole(patch.targetRole, "target")
      : currentRule.targetRole,
    match: "match" in patch ? normalizeMatch(patch.match) : currentRule.match,
    enabled: "enabled" in patch ? patch.enabled !== false : currentRule.enabled,
    sourceFilter: "sourceFilter" in patch
      ? normalizeFilter(patch.sourceFilter, "source")
      : currentRule.sourceFilter,
    targetFilter: "targetFilter" in patch
      ? normalizeFilter(patch.targetFilter, "target")
      : currentRule.targetFilter
  };
}

function normalizeId(id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new TypeError("Spatial rule id must be a non-empty string.");
  }

  return id;
}

function normalizeRole(role, label) {
  if (typeof role !== "string" || !role.trim()) {
    throw new TypeError(`Spatial rule ${label}Role must be a non-empty string.`);
  }

  return role;
}

function normalizeMatch(match) {
  if (match !== MATCH_OVERLAP) {
    throw new TypeError(`Spatial rule match must be "${MATCH_OVERLAP}".`);
  }

  return match;
}

function normalizeFilter(filter, label) {
  if (filter == null) {
    return null;
  }

  if (typeof filter !== "function") {
    throw new TypeError(`Spatial rule ${label}Filter must be a function.`);
  }

  return filter;
}

function shouldClearRuleRelations(currentRule, nextRule) {
  return (
    currentRule.enabled !== nextRule.enabled ||
    currentRule.sourceRole !== nextRule.sourceRole ||
    currentRule.targetRole !== nextRule.targetRole ||
    currentRule.match !== nextRule.match ||
    currentRule.sourceFilter !== nextRule.sourceFilter ||
    currentRule.targetFilter !== nextRule.targetFilter
  );
}

function haveRuleRolesChanged(currentRule, nextRule) {
  return (
    currentRule.sourceRole !== nextRule.sourceRole ||
    currentRule.targetRole !== nextRule.targetRole
  );
}

function syncAllPairs({
  emit,
  metrics,
  rule,
  relationsByPair,
  sourceIds,
  targetIds,
  getCachedItem
}) {
  sourceIds.forEach((sourceId) => {
    targetIds.forEach((targetId) => {
      syncPairIfNeeded({
        emit,
        metrics,
        rule,
        relationsByPair,
        sourceId,
        targetId,
        getCachedItem
      });
    });
  });
}

function syncChangedPairs({
  emit,
  metrics,
  rule,
  relationsByPair,
  sourceIds,
  targetIds,
  changedIds,
  getCachedItem
}) {
  const processedPairs = new Set();
  const changedSourceIds = collectChangedIds(sourceIds, changedIds);
  const changedTargetIds = collectChangedIds(targetIds, changedIds);

  Array.from(relationsByPair.values()).forEach((relation) => {
    if (!shouldProcessPair(changedIds, relation.sourceId, relation.targetId)) {
      return;
    }

    syncPairIfNeeded({
      emit,
      metrics,
      rule,
      relationsByPair,
      sourceId: relation.sourceId,
      targetId: relation.targetId,
      processedPairs,
      getCachedItem
    });
  });

  changedSourceIds.forEach((sourceId) => {
    targetIds.forEach((targetId) => {
      syncPairIfNeeded({
        emit,
        metrics,
        rule,
        relationsByPair,
        sourceId,
        targetId,
        processedPairs,
        getCachedItem
      });
    });
  });

  changedTargetIds.forEach((targetId) => {
    sourceIds.forEach((sourceId) => {
      syncPairIfNeeded({
        emit,
        metrics,
        rule,
        relationsByPair,
        sourceId,
        targetId,
        processedPairs,
        getCachedItem
      });
    });
  });
}

function collectChangedIds(ids, changedIds) {
  return ids.filter((id) => {
    return changedIds.has(id);
  });
}

function syncPairIfNeeded({
  emit,
  metrics,
  rule,
  relationsByPair,
  sourceId,
  targetId,
  processedPairs,
  getCachedItem
}) {
  const pairKey = makePairKey(sourceId, targetId);

  if (sourceId === targetId) {
    return;
  }

  if (processedPairs?.has(pairKey)) {
    return;
  }

  processedPairs?.add(pairKey);
  metrics?.recordPairCheck?.();

  syncPair({
    emit,
    metrics,
    rule,
    relationsByPair,
    sourceId,
    targetId,
    getCachedItem
  });
}

function syncPair({
  emit,
  metrics,
  rule,
  relationsByPair,
  sourceId,
  targetId,
  getCachedItem
}) {
  const pairKey = makePairKey(sourceId, targetId);
  const currentRelation = relationsByPair.get(pairKey) || null;
  const nextRelation = buildRelation(rule, sourceId, targetId, getCachedItem);

  if (!nextRelation) {
    if (!currentRelation) {
      return;
    }

    relationsByPair.delete(pairKey);
    emitRelation(emit, {
      metrics,
      relation: currentRelation,
      type: "relation-leave"
    });

    return;
  }

  relationsByPair.set(pairKey, nextRelation);
  emitRelation(emit, {
    metrics,
    relation: nextRelation,
    type: currentRelation ? "relation-update" : "relation-enter"
  });
}

function buildRelation(rule, sourceId, targetId, getCachedItem) {
  const sourceItem = getCachedItem(sourceId);
  const targetItem = getCachedItem(targetId);

  if (!isActiveItem(sourceItem) || !isActiveItem(targetItem)) {
    return null;
  }

  if (!sourceItem.roles.includes(rule.sourceRole)) {
    return null;
  }

  if (!targetItem.roles.includes(rule.targetRole)) {
    return null;
  }

  if (rule.sourceFilter && !rule.sourceFilter(sourceItem)) {
    return null;
  }

  if (rule.targetFilter && !rule.targetFilter(targetItem)) {
    return null;
  }

  if (rule.match !== MATCH_OVERLAP) {
    return null;
  }

  const overlapRect = getOverlapRect(sourceItem.rect, targetItem.rect);

  if (!overlapRect) {
    return null;
  }

  return {
    ruleId: rule.id,
    sourceId,
    targetId,
    sourceRoles: [...sourceItem.roles],
    targetRoles: [...targetItem.roles],
    overlapRect: cloneRect(overlapRect),
    sourceRect: cloneRect(sourceItem.rect),
    targetRect: cloneRect(targetItem.rect)
  };
}

function shouldProcessPair(changedIds, sourceId, targetId) {
  if (!changedIds) {
    return true;
  }

  return changedIds.has(sourceId) || changedIds.has(targetId);
}

function isActiveItem(item) {
  return Boolean(item && item.enabled && item.rect);
}

function normalizeIds(ids) {
  if (!Array.isArray(ids)) {
    return [];
  }

  return ids.filter((id) => {
    return typeof id === "string" && id.trim();
  });
}

function normalizeItems(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  return items.filter((item) => {
    return Boolean(item && typeof item.id === "string");
  });
}

function addRuleToRoleIndex(ruleIdsByRole, rule) {
  addRuleRole(ruleIdsByRole, rule.sourceRole, rule.id);

  if (rule.targetRole === rule.sourceRole) {
    return;
  }

  addRuleRole(ruleIdsByRole, rule.targetRole, rule.id);
}

function removeRuleFromRoleIndex(ruleIdsByRole, rule) {
  removeRuleRole(ruleIdsByRole, rule.sourceRole, rule.id);

  if (rule.targetRole === rule.sourceRole) {
    return;
  }

  removeRuleRole(ruleIdsByRole, rule.targetRole, rule.id);
}

function addRuleRole(ruleIdsByRole, role, ruleId) {
  if (!ruleIdsByRole.has(role)) {
    ruleIdsByRole.set(role, new Set());
  }

  ruleIdsByRole.get(role).add(ruleId);
}

function removeRuleRole(ruleIdsByRole, role, ruleId) {
  const ruleIds = ruleIdsByRole.get(role);

  if (!ruleIds) {
    return;
  }

  ruleIds.delete(ruleId);

  if (!ruleIds.size) {
    ruleIdsByRole.delete(role);
  }
}

function makePairKey(sourceId, targetId) {
  return `${sourceId}::${targetId}`;
}

function cloneRule(rule) {
  return {
    id: rule.id,
    sourceRole: rule.sourceRole,
    targetRole: rule.targetRole,
    match: rule.match,
    enabled: rule.enabled,
    sourceFilter: rule.sourceFilter,
    targetFilter: rule.targetFilter
  };
}

function emitRelation(emit, {
  metrics,
  relation,
  type
}) {
  metrics?.recordRelation?.(type);
  emit({
    ...cloneRelation(relation),
    type
  });
}

function cloneRelation(relation) {
  return {
    ruleId: relation.ruleId,
    sourceId: relation.sourceId,
    targetId: relation.targetId,
    sourceRoles: [...relation.sourceRoles],
    targetRoles: [...relation.targetRoles],
    overlapRect: cloneRect(relation.overlapRect),
    sourceRect: cloneRect(relation.sourceRect),
    targetRect: cloneRect(relation.targetRect)
  };
}

function cloneRect(rect) {
  if (!rect) {
    return null;
  }

  return {
    ...rect
  };
}
