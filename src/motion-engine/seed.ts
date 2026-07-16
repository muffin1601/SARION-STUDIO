/** Deterministic string -> integer seed (FNV-1a), so `planBeat`'s `seed` argument stays
 * stable across renders for a given scene id without relying on array index (which would
 * shift every downstream particle/light seed whenever scenes are reordered/split/deleted). */
export function seedFromId(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
