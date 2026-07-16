import { describe, it, expect } from "vitest";
import { searchAssets } from "../AssetSearch";
import type { IndexedAsset } from "../AssetMetadata";

const LIBRARY: IndexedAsset[] = [
  {
    id: "chatgpt", name: "ChatGPT", category: "logos",
    tags: ["ai", "openai", "chatbot"], keywords: ["chat gpt", "gpt"], colors: [], themes: [],
    variants: [], folder: "",
  },
  {
    id: "dollar-bill", name: "Dollar Bill", category: "money",
    tags: ["money", "cash", "dollar"], keywords: ["dollar", "bill", "cash"], colors: [], themes: [],
    variants: [], folder: "",
  },
  {
    id: "price-card", name: "Price Card", category: "money",
    tags: ["money", "price", "subscription"], keywords: ["price tag"], colors: [], themes: [],
    variants: [], folder: "", priority: 3,
  },
  {
    id: "arrow-down", name: "Arrow Down", category: "icons",
    tags: ["arrow", "down"], keywords: ["down arrow"], colors: [], themes: [],
    variants: [], folder: "",
  },
];

describe("AssetSearch — fuzzy matching", () => {
  it("matches 'chat gpt' (spaced) to ChatGPT via keyword", () => {
    const results = searchAssets(LIBRARY, "chat gpt");
    expect(results[0].asset.id).toBe("chatgpt");
  });

  it("'money' returns both Dollar Bill and Price Card via tags", () => {
    const results = searchAssets(LIBRARY, "money").map((r) => r.asset.id);
    expect(results).toContain("dollar-bill");
    expect(results).toContain("price-card");
  });

  it("scopes results to a category when requested", () => {
    const results = searchAssets(LIBRARY, "money", { category: "icons" });
    expect(results).toHaveLength(0);
  });

  it("tolerates a small typo via Levenshtein similarity", () => {
    const results = searchAssets(LIBRARY, "doller"); // misspelled "dollar"
    expect(results.some((r) => r.asset.id === "dollar-bill")).toBe(true);
  });

  it("respects a result limit", () => {
    const results = searchAssets(LIBRARY, "money", { limit: 1 });
    expect(results).toHaveLength(1);
  });

  it("returns nothing for a query with no plausible match", () => {
    const results = searchAssets(LIBRARY, "xyzzyquux");
    expect(results).toHaveLength(0);
  });
});
