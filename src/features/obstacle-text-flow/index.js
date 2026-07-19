if (typeof document !== "undefined" && import.meta.env?.SSR !== true) {
  import("./obstacle-text-flow.css");
}

import {
  initTextFlowDiagnostics
} from "./scripts/textFlowDiagnostics.js";
import {
  hasRequiredTextFlowDependencies
} from "./scripts/textFlowDependencies.js";
import {
  createSafeObstacleTextFlowApi
} from "./scripts/textFlowSafeApi.js";
import {
  initObstacleTextFlowController
} from "./scripts/textFlowController.js";
import {
  createPretextAdapter
} from "./scripts/pretextAdapter.js";

const ACTIVE_ROOT_MARKER = Symbol("obstacleTextFlowActiveRoot");

export function initObstacleTextFlow({
  root,
  spatial,
  window,
  document,
  pretextAdapter: injectedPretextAdapter
} = {}) {
  const diagnostics = initTextFlowDiagnostics();
  const pretextAdapter = injectedPretextAdapter || createPretextAdapter();

  if (isRootActive(root)) {
    diagnostics.add({
      type: "duplicate-initialization"
    });

    return createSafeObstacleTextFlowApi({
      diagnostics,
      pretextAdapter
    });
  }

  if (!hasRequiredTextFlowDependencies({
    root,
    spatial,
    window,
    document
  })) {
    return createSafeObstacleTextFlowApi({
      diagnostics,
      pretextAdapter
    });
  }

  markRootActive(root);

  const controller = initObstacleTextFlowController({
    root,
    spatial,
    window,
    document,
    diagnostics,
    pretextAdapter
  });

  return {
    ...controller,
    destroy() {
      clearRootActive(root);
      controller.destroy();
    }
  };
}

function isRootActive(root) {
  return Boolean(root?.[ACTIVE_ROOT_MARKER]);
}

function markRootActive(root) {
  Object.defineProperty(root, ACTIVE_ROOT_MARKER, {
    configurable: true,
    value: true
  });
}

function clearRootActive(root) {
  if (!root) {
    return;
  }

  delete root[ACTIVE_ROOT_MARKER];
}
