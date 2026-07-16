"use client";

const CHIPS = [
  "Improve the hook",
  "Increase retention",
  "Improve the thumbnail concept",
  "Reduce visual clutter",
  "Make this more premium",
  "Make the pace faster",
  "Add more motion",
  "Clean up the layout",
];

export function SuggestionChips({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CHIPS.map((chip) => (
        <button
          key={chip}
          onClick={() => onPick(chip)}
          className="text-[10px] px-2 py-1 rounded-full border border-border text-muted hover:text-white hover:border-white/30 transition-colors"
        >
          {chip}
        </button>
      ))}
    </div>
  );
}
