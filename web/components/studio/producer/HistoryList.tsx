"use client";
import { cn } from "@/lib/utils";
import type { PatchHistoryEntry } from "@/lib/engineBridge/patchHistory";
import styles from "./producer.module.css";

/** The persisted Original -> Patch -> Accepted -> Rendered timeline — distinct from the
 * session-only undo/redo stack, since this must survive reloads. Rollback restores the
 * entry's real `configBefore` snapshot via the same write path the Inspector already uses. */
export function HistoryList({ history, onRollback }: { history: PatchHistoryEntry[]; onRollback: (entryId: string) => void }) {
  if (history.length === 0) {
    return <p className={styles.improvement}>No patches accepted yet — accepted Producer patches will appear here.</p>;
  }

  return (
    <div>
      {[...history].reverse().map((entry) => (
        <div key={entry.id} className={styles.historyItem}>
          <div className={styles.historyMeta}>
            <span className={styles.historyDesc}>{entry.description}</span>
            <span className={styles.historyTime}>{new Date(entry.timestamp).toLocaleString()}</span>
            <button className={styles.link} onClick={() => onRollback(entry.id)}>
              Rollback to before this patch
            </button>
          </div>
          <span className={cn(styles.historyStatus, entry.rendered ? styles.historyStatusRendered : styles.historyStatusAccepted)}>
            {entry.rendered ? "Rendered" : "Accepted"}
          </span>
        </div>
      ))}
    </div>
  );
}
