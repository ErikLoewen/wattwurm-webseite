export function buildEditorialFrogHop({
  actor,
  gsapInstance,
  tuning,
  direction = 1,
  onHorizontalProgress,
  onLanding,
  onComplete
} = {}) {
  if (!actor || typeof gsapInstance?.timeline !== "function") return null;

  const hop = tuning.frogHop;
  const jumpState = { horizontalProgress: 0 };
  const airborneDuration = hop.takeoffDuration + hop.ascentDuration + hop.descentDuration;
  let position = 0;
  const timeline = gsapInstance.timeline({
    onComplete() {
      gsapInstance.set?.(actor, { clearProps: "transform" });
      onComplete?.();
    }
  });

  timeline.to(actor, {
      scaleX: hop.anticipationScaleX,
      scaleY: hop.anticipationScaleY,
      duration: hop.anticipationDuration,
      ease: "power1.in"
    }, position);
  position += hop.anticipationDuration;
  timeline.to(jumpState, {
    horizontalProgress: 1,
    duration: airborneDuration,
    ease: "none",
    onUpdate() {
      onHorizontalProgress?.(jumpState.horizontalProgress);
    }
  }, position);
  timeline.to(actor, {
      y: -hop.jumpHeightPx * 0.55,
      scaleX: hop.airborneScaleX,
      scaleY: hop.airborneScaleY,
      rotation: (direction > 0 ? hop.forwardRotationDeg : hop.reverseRotationDeg) * 0.6,
      duration: hop.takeoffDuration,
      ease: "power2.out"
    }, position);
  position += hop.takeoffDuration;
  timeline.to(actor, {
      y: -hop.jumpHeightPx,
      rotation: direction > 0 ? hop.forwardRotationDeg : hop.reverseRotationDeg,
      duration: hop.ascentDuration,
      ease: "power2.out"
    }, position);
  position += hop.ascentDuration;
  timeline.to(actor, {
      y: 0,
      rotation: 0,
      duration: hop.descentDuration,
      ease: "power2.in",
      onComplete() {
        onHorizontalProgress?.(1);
        onLanding?.();
      }
    }, position);
  position += hop.descentDuration;
  timeline.to(actor, {
      y: 0,
      scaleX: hop.landingScaleX,
      scaleY: hop.landingScaleY,
      duration: hop.landingDuration,
      ease: "power1.out"
    }, position);
  position += hop.landingDuration;
  timeline.to(actor, {
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      duration: hop.recoveryDuration,
      ease: "power1.out"
    }, position);

  return timeline;
}
