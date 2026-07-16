"use client";
import { useEffect, useState } from "react";
import { ImageIcon, Search } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shell/EmptyState";
import styles from "../ContextPanel.module.css";

interface SearchResult {
  id: string;
  name: string;
  category: string;
  score: number;
  variants: Array<{ publicPath?: string }>;
}

/** Read-only asset browser (project-wide, not layer-scoped) — real `AssetEngine` results, via
 * either a category browse or a text search. Replacing a specific layer's asset still happens
 * in the Inspector's Assets tab, which has the selected-layer context this panel doesn't. */
export function AssetsSection({ projectId }: { projectId: string }) {
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);

  // Default to a browsable view, not an empty search box — a creator shouldn't need to
  // already know the right keyword before they can see what's in the library.
  useEffect(() => {
    api.getAssets(projectId).then((res) => {
      const cats = res.categories ?? [];
      setCategories(cats);
      if (cats.length > 0) browseCategory(cats[0]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function browseCategory(category: string) {
    setActiveCategory(category);
    setQuery("");
    api.track(projectId, { type: "client", action: "asset_category_browsed", category });
    const res = await api.getAssets(projectId, undefined, category);
    setResults(res.results ?? []);
    setSearched(true);
  }

  async function runSearch() {
    if (!query.trim()) return;
    setActiveCategory(null);
    api.track(projectId, { type: "client", action: "asset_searched", query });
    const res = await api.getAssets(projectId, query);
    setResults(res.results ?? []);
    setSearched(true);
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && runSearch()}
          placeholder="Search assets…"
          style={{
            flex: 1,
            background: "var(--bg-2)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-md)",
            padding: "8px 10px",
            fontSize: "var(--text-sm)",
            color: "var(--text-primary)",
            outline: "none",
          }}
        />
        <button
          onClick={runSearch}
          style={{ width: 36, borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)", background: "var(--bg-2)", color: "var(--text-secondary)" }}
        >
          <Search size={14} style={{ margin: "0 auto" }} />
        </button>
      </div>

      {categories.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => browseCategory(cat)}
              style={{
                fontSize: "var(--text-2xs)",
                padding: "4px 10px",
                borderRadius: "var(--radius-full)",
                border: `1px solid ${cat === activeCategory ? "var(--accent-primary)" : "var(--border-subtle)"}`,
                background: cat === activeCategory ? "var(--accent-soft, rgba(62,166,255,0.12))" : "var(--bg-2)",
                color: cat === activeCategory ? "var(--accent-primary)" : "var(--text-secondary)",
                textTransform: "capitalize",
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {!searched ? (
        <EmptyState icon={ImageIcon} title="Loading your asset library…" description="Categories are read straight from the Asset Engine." />
      ) : results.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="No matches"
          description={activeCategory ? `No assets indexed in "${activeCategory}" yet.` : `Nothing found for "${query}" — try a broader term.`}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {results.map((r) => (
            <div key={r.id} className={cn(styles.listItem)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "default" }}>
              <div style={{ width: 32, height: 32, borderRadius: 6, background: "var(--bg-3)", flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <p className={styles.listItemTitle}>{r.name}</p>
                <p className={styles.listItemMeta}>{activeCategory ? r.category : `${r.category} · score ${r.score.toFixed(2)}`}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
