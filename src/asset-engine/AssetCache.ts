/**
 * Small generic LRU cache. Used by AssetLoader to avoid re-reading the same
 * file (or re-resolving the same query) repeatedly during a render, without
 * ever holding the whole asset library's bytes in memory at once.
 */
export class AssetCache<V> {
  private map = new Map<string, V>();

  constructor(private maxEntries: number = 200) {}

  get(key: string): V | undefined {
    const value = this.map.get(key);
    if (value === undefined) return undefined;
    // touch: move to most-recently-used position
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
  }

  has(key: string): boolean {
    return this.map.has(key);
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}
