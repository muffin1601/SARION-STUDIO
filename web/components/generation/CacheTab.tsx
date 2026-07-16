import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { GenerationCacheDocument } from "@engine/generation-engine/GenerationCache";

export function CacheTab({ cache }: { cache: GenerationCacheDocument }) {
  const entries = Object.values(cache);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generation cache</CardTitle>
        <CardDescription>{entries.length} cached prompt(s) — a repeated identical request reuses these instead of re-generating.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {entries.length === 0 && <p className="text-sm text-muted">Cache is empty.</p>}
        {entries.map((entry) => (
          <div key={entry.promptHash} className="rounded-lg border border-border/60 bg-background/40 p-3 text-xs">
            <p className="text-white truncate">{entry.compiledPrompt}</p>
            <p className="text-muted mt-1">
              {entry.provider} · seed {entry.seed} · reused {entry.reuseCount}x · {entry.projectIds.length} project(s)
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
