import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { GenerationQueueItem } from "@engine/generation-engine/types";

export function GeneratedAssetsTab({ queue }: { queue: GenerationQueueItem[] }) {
  const succeeded = queue.filter((q) => q.status === "succeeded");

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {succeeded.length} asset(s) actually generated. {queue.length - succeeded.length} item(s) could not be generated (no real provider configured — see Providers tab).
      </p>
      {succeeded.length === 0 ? (
        <p className="text-sm text-muted">No successfully generated assets yet.</p>
      ) : (
        succeeded.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-4 flex items-center justify-between">
              <p className="text-sm text-white">{item.request.subject}</p>
              <Badge variant="success">succeeded</Badge>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
