import {
  discoverOverlapDom
} from "./overlapDomDiscovery.js";
import {
  OVERLAP_CALLBACK_REASONS
} from "./utils/overlapReasons.js";

export function syncOverlapDiscovery({
  root,
  diagnostics,
  spatialItems,
  relations
}) {
  const discovered = discoverOverlapDom({
    root,
    diagnostics
  });
  const syncResult = spatialItems.syncDiscoveredItems(discovered, {
    beforeRemoveSource(sourceId) {
      relations.unregisterSource(
        sourceId,
        OVERLAP_CALLBACK_REASONS.SOURCE_REMOVED
      );
    },
    beforeRemoveTarget(targetId) {
      relations.unregisterTarget(
        targetId,
        OVERLAP_CALLBACK_REASONS.TARGET_REMOVED
      );
    }
  });

  return {
    ...discovered,
    ...syncResult
  };
}
