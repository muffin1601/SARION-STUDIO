import fs from "fs";
import path from "path";
import type { ConversationTurn } from "@engine/copilot/ConversationMemory";
import { appendTurn } from "@engine/copilot/ConversationMemory";
import { projectDir } from "./paths";

/** Per-project only — a copy of `appendTurn`'s 40-turn cap is enforced here too since this
 * is the actual persisted store; never shared or merged across projects. */
function historyPath(projectId: string): string {
  return path.join(projectDir(projectId), "copilot-history.json");
}

export function readCopilotHistory(projectId: string): ConversationTurn[] {
  const file = historyPath(projectId);
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

export function appendCopilotHistory(projectId: string, turn: ConversationTurn): ConversationTurn[] {
  const next = appendTurn(readCopilotHistory(projectId), turn);
  fs.writeFileSync(historyPath(projectId), JSON.stringify(next, null, 2));
  return next;
}
