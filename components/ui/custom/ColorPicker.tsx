"use client";

import React, { useEffect, useRef } from "react";
import { PLAYER_COLORS, type PlayerColor } from "@/lib/types";
import PlayerToken from "./PlayerToken";

/**
 * Popover for choosing one of the preset player colours.
 * Closes on outside click or Escape. Any element with `data-color-picker-trigger`
 * is ignored for outside clicks so the trigger button can also toggle it.
 */
export default function ColorPicker({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (color: PlayerColor) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current?.contains(target)) return;
      if (target.closest?.("[data-color-picker-trigger]")) return;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="absolute right-2 top-full z-50 mt-1 w-56 rounded-lg border border-border-strong bg-background p-3 shadow-xl"
    >
      <p className="mb-2 text-xs font-semibold text-muted-foreground">Pick a colour</p>

      <div className="grid grid-cols-4 gap-2">
        {PLAYER_COLORS.map((c) => {
          const selected = c.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              aria-label={`Use colour ${c}`}
              aria-pressed={selected}
              onClick={() => onChange(c)}
              className={`flex items-center justify-center rounded-full p-0.5 transition hover:scale-110 ${
                selected ? "ring-1 ring-foreground p-0" : ""
              }`}
            >
              <PlayerToken color={c} className="size-9" />
            </button>
          );
        })}
      </div>
    </div>
  );
}