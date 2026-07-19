export const PAIR_KEY_SEPARATOR = "::";

export function createPairKey(sourceItemId, targetItemId) {
  return `${sourceItemId}${PAIR_KEY_SEPARATOR}${targetItemId}`;
}
