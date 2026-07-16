import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import type { ProductionDiagnostics } from "@/lib/engineBridge/diagnostics";

export function ErrorsTab({ errors }: Pick<ProductionDiagnostics, "errors">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Errors</CardTitle>
        <CardDescription>{errors.length} error-level log entries.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {errors.length === 0 && <p className="text-sm text-muted">No errors recorded — clean run.</p>}
        {[...errors].reverse().map((e, i) => (
          <div key={i} className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-xs">
            <p className="text-white">{e.stage} · {e.sourceEngine}</p>
            <p className="text-danger mt-1">{e.errors?.join(" ") ?? e.message}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
