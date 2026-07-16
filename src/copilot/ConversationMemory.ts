export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const MAX_TURNS = 40;
const MAX_CONTEXT_TURNS = 10;

/** Pure in-memory list operations — persistence (per-project file, never cross-project) is
 * the web layer's job (`web/lib/engineBridge/copilotHistory.ts`), exactly like
 * ContextBuilder/ConversationMemory's fs-free convention elsewhere in this package. */
export function appendTurn(history: ConversationTurn[], turn: ConversationTurn): ConversationTurn[] {
  const next = [...history, turn];
  return next.length > MAX_TURNS ? next.slice(next.length - MAX_TURNS) : next;
}

/** The slice of history handed to Gemini as context — recent turns only, to keep prompts small. */
export function recentTurnsForContext(history: ConversationTurn[]): Array<{ role: "user" | "assistant"; content: string }> {
  return history.slice(-MAX_CONTEXT_TURNS).map((t) => ({ role: t.role, content: t.content }));
}
