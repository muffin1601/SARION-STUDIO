"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ContextMenuItem {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface Point {
  x: number;
  y: number;
}

/**
 * A minimal, dependency-free right-click menu — no Radix primitive for this exists in the
 * app yet, and this stays self-contained rather than pulling in a new package. Opens at the
 * cursor, closes on outside click / Escape / scroll, and clamps itself inside the viewport.
 */
export function useContextMenu() {
  const [point, setPoint] = useState<Point | null>(null);

  function onContextMenu(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setPoint({ x: e.clientX, y: e.clientY });
  }

  return { point, onContextMenu, close: () => setPoint(null) };
}

export function ContextMenu({ point, items, onClose }: { point: Point | null; items: ContextMenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const triggerElRef = useRef<Element | null>(null);

  // WAI-ARIA menu pattern: opening moves focus into the menu, closing returns it to
  // whatever triggered the menu (the clip/row that was right-clicked), and Up/Down/Home/End
  // rove focus between items the same way a native context menu does.
  useEffect(() => {
    if (!point) return;
    triggerElRef.current = document.activeElement;
    const first = ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
    first?.focus();

    function handlePointerDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
      const menuItems = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);
      if (menuItems.length === 0) return;
      e.preventDefault();
      const currentIndex = menuItems.indexOf(document.activeElement as HTMLButtonElement);
      let nextIndex = 0;
      if (e.key === "ArrowDown") nextIndex = (currentIndex + 1) % menuItems.length;
      else if (e.key === "ArrowUp") nextIndex = (currentIndex - 1 + menuItems.length) % menuItems.length;
      else if (e.key === "End") nextIndex = menuItems.length - 1;
      menuItems[nextIndex]?.focus();
    }
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", onClose, true);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", onClose, true);
      if (triggerElRef.current instanceof HTMLElement) triggerElRef.current.focus();
    };
  }, [point, onClose]);

  if (!point || typeof document === "undefined") return null;

  const clampedLeft = Math.min(point.x, window.innerWidth - 200);
  const clampedTop = Math.min(point.y, window.innerHeight - items.length * 32 - 16);

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-orientation="vertical"
      className="fixed z-[200] min-w-[180px] rounded-lg border border-border bg-surfaceStrong/95 backdrop-blur py-1 shadow-2xl"
      style={{ left: Math.max(8, clampedLeft), top: Math.max(8, clampedTop) }}
    >
      {items.map((item, i) => (
        <button
          key={i}
          type="button"
          role="menuitem"
          disabled={item.disabled}
          onClick={() => {
            onClose();
            item.onSelect();
          }}
          className={cn(
            "flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:bg-white/10",
            item.disabled ? "text-muted/40 cursor-not-allowed" : item.danger ? "text-danger hover:bg-danger/10" : "text-white hover:bg-white/8"
          )}
        >
          {item.icon && <item.icon className="h-3.5 w-3.5 shrink-0" />}
          {item.label}
        </button>
      ))}
    </div>,
    document.body
  );
}
