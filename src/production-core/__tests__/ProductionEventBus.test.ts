import { describe, it, expect } from "vitest";
import { ProductionEventBus } from "../ProductionEventBus";

describe("ProductionEventBus", () => {
  it("notifies subscribed listeners synchronously on emit", () => {
    const bus = new ProductionEventBus();
    const received: string[] = [];
    bus.on((e) => received.push(e.name));

    bus.emit("ShotPlanned", "proj-1", "planning", "ShotPlanner");
    expect(received).toEqual(["ShotPlanned"]);
  });

  it("drain() returns all emitted events and clears its own buffer", () => {
    const bus = new ProductionEventBus();
    bus.emit("StoryboardReady", "proj-1", "analyze", "StoryEngine");
    bus.emit("CompositionReady", "proj-1", "composition", "CompositionEngine");

    const drained = bus.drain();
    expect(drained.map((e) => e.name)).toEqual(["StoryboardReady", "CompositionReady"]);
    expect(bus.drain()).toEqual([]);
  });

  it("attaches real projectId/stageName/sourceEngine/timestamp to every event", () => {
    const bus = new ProductionEventBus();
    const event = bus.emit("RenderCompleted", "proj-42", "render", "Renderer", { fileSizeBytes: 123 });
    expect(event.projectId).toBe("proj-42");
    expect(event.stageName).toBe("render");
    expect(event.sourceEngine).toBe("Renderer");
    expect(event.data).toEqual({ fileSizeBytes: 123 });
    expect(new Date(event.timestamp).toString()).not.toBe("Invalid Date");
  });
});
