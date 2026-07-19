const ACTIVE_FROG_INSTANCE = Symbol("activeFrogScrollInstance");

export function claimFrogScene({ scene, owner } = {}) {
  if (!scene || scene[ACTIVE_FROG_INSTANCE]) {
    return false;
  }

  Object.defineProperty(scene, ACTIVE_FROG_INSTANCE, {
    configurable: true,
    value: owner
  });
  return true;
}

export function releaseFrogScene({ scene, owner } = {}) {
  if (scene?.[ACTIVE_FROG_INSTANCE] !== owner) {
    return false;
  }

  delete scene[ACTIVE_FROG_INSTANCE];
  return true;
}

export function initFrogLifecycle({
  scene,
  owner,
  diagnostics,
  removeMediaListener,
  destroyMotion,
  destroyPreloader,
  destroyPose,
  destroyActor,
  clearReferences
} = {}) {
  let destroyed = false;

  return {
    isDestroyed() {
      return destroyed;
    },
    destroy() {
      if (destroyed) {
        return false;
      }

      destroyed = true;
      diagnostics?.setLifecycle?.("destroyed");
      removeMediaListener?.();
      destroyMotion?.();
      destroyPreloader?.();
      destroyPose?.();
      destroyActor?.();

      releaseFrogScene({ scene, owner });

      clearReferences?.();
      return true;
    }
  };
}
