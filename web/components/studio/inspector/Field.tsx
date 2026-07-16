"use client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-[11px] text-muted uppercase tracking-wide">{children}</label>;
}

export function LabeledSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function LabeledNumber({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onCommit: (v: number) => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Input
        type="number"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        key={value}
        onBlur={(e) => {
          const parsed = parseFloat(e.target.value);
          if (!Number.isNaN(parsed)) onCommit(parsed);
        }}
        className="mt-1"
      />
    </div>
  );
}

export function LabeledSlider({
  label,
  value,
  min,
  max,
  step = 0.01,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <FieldLabel>{label}</FieldLabel>
        <span className="text-[11px] text-white/70 tabular-nums">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        key={value}
        onMouseUp={(e) => onCommit(parseFloat((e.target as HTMLInputElement).value))}
        onTouchEnd={(e) => onCommit(parseFloat((e.target as HTMLInputElement).value))}
        className="mt-1.5 w-full accent-primary"
      />
    </div>
  );
}

export function LabeledToggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <FieldLabel>{label}</FieldLabel>
      <button
        onClick={() => onChange(!value)}
        className={`h-5 w-9 rounded-full transition-colors relative ${value ? "bg-primary" : "bg-white/15"}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${value ? "translate-x-4" : "translate-x-0.5"}`}
        />
      </button>
    </div>
  );
}

export function LabeledText({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Input defaultValue={value} key={value} onBlur={(e) => onCommit(e.target.value)} className="mt-1" />
    </div>
  );
}

export function LabeledColor({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="color"
          defaultValue={value.startsWith("#") ? value : "#3EA6FF"}
          key={value}
          onBlur={(e) => onCommit(e.target.value)}
          className="h-9 w-9 rounded-md border border-border bg-transparent"
        />
        <Input defaultValue={value} key={`${value}-text`} onBlur={(e) => onCommit(e.target.value)} className="flex-1" />
      </div>
    </div>
  );
}
