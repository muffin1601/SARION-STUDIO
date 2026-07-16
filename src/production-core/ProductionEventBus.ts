import type { ProductionEvent, ProductionEventName } from "./types";

export type ProductionEventListener = (event: ProductionEvent) => void;

/**
 * Real synchronous pub/sub, scoped to one pipeline run (one bridge function call). Does NOT
 * persist across requests by itself — Next.js's per-route module isolation (documented in
 * `web/lib/engineBridge/jobs.ts`) means an in-memory singleton bus can't reliably be shared
 * across route instances anyway. `drain()` hands the caller every event emitted during this
 * run so the engineBridge wrapper can persist them to `production-events.json` — that file,
 * not this class, is the durable event log.
 */
export class ProductionEventBus {
  private listeners: ProductionEventListener[] = [];
  private emitted: ProductionEvent[] = [];

  on(listener: ProductionEventListener): void {
    this.listeners.push(listener);
  }

  emit(name: ProductionEventName, projectId: string, stageName: string, sourceEngine: string, data?: Record<string, unknown>): ProductionEvent {
    const event: ProductionEvent = { name, projectId, stageName, sourceEngine, timestamp: new Date().toISOString(), data };
    this.emitted.push(event);
    for (const listener of this.listeners) listener(event);
    return event;
  }

  drain(): ProductionEvent[] {
    const events = this.emitted;
    this.emitted = [];
    return events;
  }
}
