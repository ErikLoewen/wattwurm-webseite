export function discoverEditorialFrog({ track } = {}) {
  const position = track?.querySelector?.("[data-editorial-frog]") || null;
  const actor = position?.querySelector?.(".editorial-frog__actor") || null;
  const image = actor?.querySelector?.(".editorial-frog__image") || null;
  const valid = Boolean(position && actor && image && position.parentElement === track);

  return Object.freeze({
    valid,
    position,
    actor,
    image,
    error: valid ? null : "Missing editorial frog inside the horizontal track."
  });
}
