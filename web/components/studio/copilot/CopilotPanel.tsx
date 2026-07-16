"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Loader2, Check, X } from "lucide-react";
import type { CopilotAction, CopilotPlan } from "@engine/copilot/types";
import type { ConversationTurn } from "@engine/copilot/ConversationMemory";
import { api } from "@/lib/api";
import { sendCopilotPromptForPlan } from "@/lib/copilotPlan";
import { useEditorStore } from "@/lib/stores/editorStore";
import { useToast } from "@/components/ui/Toast";
import { friendlyErrorMessage } from "@/lib/friendlyError";
import { Button } from "@/components/ui/Button";
import { SuggestionChips } from "./SuggestionChips";
import { PlanPreviewCard } from "./PlanPreviewCard";

interface DisplayMessage {
  role: "user" | "assistant";
  content: string;
}

export function CopilotPanel({ projectId }: { projectId: string }) {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [plan, setPlan] = useState<CopilotPlan | null>(null);
  const [accepted, setAccepted] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const selectedSceneId = useEditorStore((s) => s.selectedSceneId);
  const selectedLayerId = useEditorStore((s) => s.selectedLayerId);
  const applyConfig = useEditorStore((s) => s.applyConfig);
  const pendingCopilotPrompt = useEditorStore((s) => s.pendingCopilotPrompt);
  const setPendingCopilotPrompt = useEditorStore((s) => s.setPendingCopilotPrompt);
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  // "Send to Copilot" on a Producer finding lands here — one click fills the input with the
  // finding's own words, ready to review/edit and send, instead of re-describing the same
  // problem from scratch in a second chat.
  useEffect(() => {
    if (!pendingCopilotPrompt) return;
    setInput(pendingCopilotPrompt);
    setPendingCopilotPrompt(null);
    inputRef.current?.focus();
  }, [pendingCopilotPrompt, setPendingCopilotPrompt]);

  useEffect(() => {
    api
      .copilotHistory(projectId)
      .then(({ history }) => setMessages(history.map((t: ConversationTurn) => ({ role: t.role, content: t.content }))))
      .catch(() => {});
  }, [projectId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, streamingText, plan]);

  async function send(prompt: string) {
    if (!prompt.trim() || loading) return;
    setInput("");
    setPlan(null);
    setMessages((m) => [...m, { role: "user", content: prompt }]);
    setStreamingText("");
    setLoading(true);

    try {
      const data = await sendCopilotPromptForPlan(projectId, { prompt, selectedSceneId, selectedLayerId }, (chunk) =>
        setStreamingText((prev) => (prev ?? "") + chunk)
      );
      finishPlan(data);
    } catch (err) {
      toast.push({ variant: "error", title: "Copilot request failed", description: friendlyErrorMessage(err) });
      setStreamingText(null);
    } finally {
      setLoading(false);
    }
  }

  function finishPlan(data: CopilotPlan) {
    setStreamingText(null);
    setMessages((m) => [...m, { role: "assistant", content: data.reasoning }]);
    if (data.actions.length > 0) {
      setPlan(data);
      setAccepted(new Set(data.actions.map((_, i) => i)));
    }
  }

  async function applySelected() {
    if (!plan) return;
    const selected: CopilotAction[] = plan.actions.filter((_, i) => accepted.has(i));
    if (selected.length === 0) {
      setPlan(null);
      return;
    }
    setApplying(true);
    try {
      const { config, executed } = await api.copilotApply(projectId, selected);
      applyConfig(config);
      const failed = executed.filter((e) => !e.ok);
      if (failed.length > 0) {
        toast.push({ variant: "error", title: `${failed.length} action(s) failed`, description: failed[0].error });
      } else {
        toast.push({ variant: "success", title: "Copilot changes applied" });
      }
    } catch (err) {
      toast.push({ variant: "error", title: "Couldn't apply changes", description: err instanceof Error ? err.message : undefined });
    } finally {
      setApplying(false);
      setPlan(null);
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div ref={scrollRef} className="flex-1 overflow-y-auto flex flex-col gap-2 p-1">
        {messages.length === 0 && !streamingText && (
          <div className="text-[11px] text-muted px-1 py-2 space-y-3">
            <p>Describe what you want changed — the Copilot reasons with Gemini and proposes real edits through the existing engines.</p>
            <SuggestionChips onPick={send} />
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`rounded-lg px-2.5 py-2 text-[11px] leading-relaxed ${m.role === "user" ? "bg-primary/10 text-white ml-4" : "bg-surface text-muted mr-1"}`}>
            {m.content}
          </div>
        ))}

        {streamingText !== null && (
          <div className="rounded-lg px-2.5 py-2 text-[11px] leading-relaxed bg-surface text-muted mr-1">
            {streamingText || <Loader2 className="h-3 w-3 animate-spin inline" />}
          </div>
        )}

        {plan && (
          <div className="flex flex-col gap-1.5 border-t border-border pt-2 mt-1">
            <p className="text-[10px] text-muted uppercase tracking-wide">Proposed changes ({plan.actions.length})</p>
            {plan.actions.map((action, i) => (
              <PlanPreviewCard
                key={i}
                action={action}
                checked={accepted.has(i)}
                onToggle={(checked) =>
                  setAccepted((prev) => {
                    const next = new Set(prev);
                    if (checked) next.add(i);
                    else next.delete(i);
                    return next;
                  })
                }
              />
            ))}
            {plan.suggestions.length > 0 && (
              <div className="mt-1 space-y-1">
                {plan.suggestions.map((s, i) => (
                  <p key={i} className="text-[10px] text-muted/70 italic">
                    {s}
                  </p>
                ))}
              </div>
            )}
            <div className="flex gap-2 mt-1">
              <Button size="sm" onClick={applySelected} disabled={applying}>
                {applying ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                Apply {accepted.size < plan.actions.length ? "Selected" : "All"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPlan(null)} disabled={applying}>
                <X className="h-3 w-3" /> Reject
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-border p-2 flex gap-1.5 shrink-0">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder="Make this scene more cinematic…"
          disabled={loading}
          className="flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-primary/60"
        />
        <Button size="icon" onClick={() => send(input)} disabled={loading || !input.trim()}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );
}
