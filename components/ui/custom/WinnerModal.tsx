"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Home, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { EASE, Player } from "@/lib/types";
import PlayerToken from "./PlayerToken";

interface WinnerModalProps {
  open: boolean;
  winner: (Player & { cash?: number }) | undefined;
  isMe: boolean;
  isHost: boolean;
  propertiesCount: number;
  onNewGame: () => void;
  onClose: () => void;
  onLeave: () => void;
}

const CONFETTI = [
  { x: -120, y: -90, delay: 0.05, color: "#FACC15", size: 8, rotate: -35 },
  { x: 115, y: -95, delay: 0.1, color: "#14B8A6", size: 9, rotate: 45 },
  { x: -145, y: -20, delay: 0.15, color: "#F472B6", size: 7, rotate: 70 },
  { x: 145, y: -25, delay: 0.08, color: "#60A5FA", size: 8, rotate: -60 },
  { x: -95, y: 75, delay: 0.18, color: "#34D399", size: 7, rotate: 25 },
  { x: 100, y: 80, delay: 0.12, color: "#FB923C", size: 9, rotate: -40 },
  { x: -55, y: -120, delay: 0.2, color: "#A78BFA", size: 7, rotate: 55 },
  { x: 60, y: -115, delay: 0.14, color: "#FACC15", size: 6, rotate: -25 },
];

export default function WinnerModal({
  open,
  winner,
  isMe,
  isHost,
  propertiesCount,
  onNewGame,
  onClose,
  onLeave,
}: WinnerModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const accent = winner?.color ?? "#14B8A6";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Game Winner"
            initial={{ opacity: 0, scale: 0.84, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 12 }}
            transition={{ type: "spring", stiffness: 280, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm overflow-visible rounded-2xl border border-border-strong bg-surface-subtle p-6 text-center shadow-2xl"
          >
            {/* Radial glow behind card */}
            <motion.div
              aria-hidden
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: [0.35, 0.55, 0.35], scale: [0.95, 1.08, 0.95] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute -inset-6 -z-10 rounded-full blur-2xl"
              style={{ backgroundColor: accent }}
            />

            {/* Confetti burst */}
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
              {CONFETTI.map((c, idx) => (
                <motion.span
                  key={idx}
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0, rotate: 0 }}
                  animate={{
                    opacity: [0, 1, 1, 0],
                    x: [0, c.x * 0.7, c.x],
                    y: [0, c.y * 0.75, c.y + 24],
                    scale: [0, 1.2, 0.9],
                    rotate: [0, c.rotate, c.rotate * 2],
                  }}
                  transition={{
                    duration: 1.6,
                    delay: c.delay,
                    repeat: Infinity,
                    repeatDelay: 1.2,
                    ease: "easeOut",
                  }}
                  className="absolute left-1/2 top-1/3 rounded-xs"
                  style={{
                    width: c.size,
                    height: c.size,
                    backgroundColor: c.color,
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X size={15} />
            </button>

            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE, delay: 0.1 }}
              className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-warning"
            >
              <Trophy size={13} />
              <span>{isMe ? "Victory!" : "Game Over"}</span>
              <Sparkles size={13} />
            </motion.div>

            {/* Animated Winner Token + Crown */}
            <div className="relative mx-auto my-3 flex size-24 items-center justify-center">
              <motion.div
                animate={{ scale: [1, 1.18, 1], opacity: [0.45, 0.12, 0.45] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-0 rounded-full"
                style={{ border: `3px solid ${accent}` }}
              />

              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 18, delay: 0.15 }}
                className="relative"
              >
                <PlayerToken color={accent} className="size-18 shadow-xl" />

                <motion.div
                  initial={{ y: -16, opacity: 0, rotate: -18 }}
                  animate={{ y: [0, -4, 0], opacity: 1, rotate: [-6, 4, -6] }}
                  transition={{
                    y: { duration: 1.8, repeat: Infinity, ease: "easeInOut", delay: 0.3 },
                    rotate: { duration: 2.2, repeat: Infinity, ease: "easeInOut", delay: 0.3 },
                    opacity: { duration: 0.3, delay: 0.25 },
                  }}
                  className="absolute -top-5 left-1/2 -translate-x-1/2 text-warning drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]"
                >
                  <Crown size={28} fill="currentColor" />
                </motion.div>
              </motion.div>
            </div>

            <motion.h2
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE, delay: 0.2 }}
              className="mt-2 text-2xl font-black tracking-tight text-foreground"
            >
              {winner ? `${winner.name} wins!` : "We have a winner!"}
            </motion.h2>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.28 }}
              className="mt-1 text-xs text-muted-foreground"
            >
              {isMe ? "You ruled the economy." : `${winner?.name ?? "The winner"} ruled the economy.`}
            </motion.p>

            {winner && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: EASE, delay: 0.34 }}
                className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-background/80 p-3 text-xs"
              >
                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Final Cash
                  </span>
                  <span className="text-sm font-bold text-emerald-400">
                    ${winner.cash ?? 0}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Properties
                  </span>
                  <span className="text-sm font-bold text-foreground">
                    {propertiesCount}
                  </span>
                </div>
              </motion.div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE, delay: 0.4 }}
              className="mt-5 flex flex-col gap-2"
            >
              <button
                type="button"
                disabled={!isHost}
                onClick={onNewGame}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={15} />
                New game
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-border-strong px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
                >
                  View board
                </button>
                <button
                  type="button"
                  onClick={onLeave}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-border-strong px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
                >
                  <Home size={14} />
                  Back to home
                </button>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
