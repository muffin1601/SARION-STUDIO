import type { PropProfile } from "./types";

/** The PRD's own default prop vocabulary — seeded into a new project's Visual Memory so there's
 * always a reusable baseline set before any custom props are added. */
export const DEFAULT_PROPS: Array<Pick<PropProfile, "name" | "category" | "description">> = [
  { name: "Laptop", category: "tech", description: "Modern silver laptop, closed-lid logo visible" },
  { name: "Phone", category: "tech", description: "Modern smartphone, dark colorway" },
  { name: "Notebook", category: "personal", description: "Plain hardcover notebook" },
  { name: "Desk", category: "furniture", description: "Minimal standing desk" },
  { name: "Coffee Mug", category: "personal", description: "Matte ceramic mug" },
  { name: "Monitor", category: "tech", description: "Slim-bezel external monitor" },
  { name: "Keyboard", category: "tech", description: "Low-profile mechanical keyboard" },
  { name: "Camera", category: "tech", description: "Mirrorless camera body" },
  { name: "Robot", category: "other", description: "Small friendly desk robot" },
  { name: "Server Rack", category: "tech", description: "Compact server rack with status LEDs" },
  { name: "AI Hologram", category: "other", description: "Abstract glowing holographic UI projection" },
];

export function findPropByName(props: PropProfile[], name: string): PropProfile | undefined {
  return props.find((p) => p.name.toLowerCase() === name.toLowerCase());
}

export function upsertProp(props: PropProfile[], prop: PropProfile): PropProfile[] {
  const idx = props.findIndex((p) => p.id === prop.id);
  if (idx === -1) return [...props, prop];
  const next = [...props];
  next[idx] = prop;
  return next;
}

export function seedDefaultProps(): PropProfile[] {
  const now = new Date(0).toISOString();
  return DEFAULT_PROPS.map((p, i) => ({ id: `default-prop-${i}`, reusable: true, createdAt: now, ...p }));
}
