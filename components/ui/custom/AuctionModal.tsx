"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Gavel } from "lucide-react";
import { socket } from "@/lib/socket";
import {
  AuctionState,
  EASE,
  getGroupKey,
  getPropertyGroupStyle,
  Player,
  PROPERTY_SETS,
  TILES,
} from "@/lib/types";
import PlayerToken from "./PlayerToken";

interface AuctionModalProps {
  auction: AuctionState | null | undefined;
  players: Player[];
  myPlayerId: string;
  myCash: number;
  amBankrupt: boolean;
}

const BID_INCREMENTS = [2, 10, 100] as const;

export default function AuctionModal({
  auction,
  players,
  myPlayerId,
  myCash,
  amBankrupt,
}: AuctionModalProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [timerFlags, setTimerFlags] = useState({ urgent: false, expired: false });

  useEffect(() => {
    if (!auction) return;

    let rafId = 0;
    const duration = Math.max(1, auction.durationMs);

    const tick = () => {
      const remaining = Math.max(0, auction.endsAt - Date.now());
      const fraction = Math.min(1, remaining / duration);

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${fraction})`;
      }
      if (textRef.current) {
        textRef.current.textContent = `${(remaining / 1000).toFixed(1)}s`;
      }

      const urgent = remaining <= 3000;
      const expired = remaining <= 0;
      setTimerFlags((prev) =>
        prev.urgent === urgent && prev.expired === expired ? prev : { urgent, expired }
      );

      if (remaining > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [auction]);

  const tile = auction ? TILES[auction.tileIndex] : undefined;
  const highestBidder = auction?.highestBidderId
    ? players.find((p) => p.id === auction.highestBidderId)
    : undefined;
  const starter = auction ? players.find((p) => p.id === auction.starterId) : undefined;
  const isHighestBidder = Boolean(auction && auction.highestBidderId === myPlayerId);
  const isUrgent = timerFlags.urgent;
  const isExpired = timerFlags.expired;

  const groupKey = tile ? getGroupKey(tile) : null;
  const setMeta = groupKey ? PROPERTY_SETS[groupKey] : null;
  const tileStyle = getPropertyGroupStyle(
    groupKey ?? tile?.kind ?? "property",
    setMeta?.color ?? "#64748B"
  );

  return (
    <AnimatePresence>
      {auction && tile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Auction for ${tile.name}`}
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="w-full max-w-sm rounded-xl border border-border-strong bg-surface-subtle p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-400">
                <Gavel size={18} />
                <span className="text-sm font-bold uppercase tracking-wider">Auction</span>
              </div>
              <div
                className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                  isUrgent
                    ? "bg-red-500/20 text-red-400"
                    : "bg-surface-elevated text-foreground"
                }`}
              >
                <Clock size={12} />
                <span ref={textRef} />
              </div>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-background">
              <div
                ref={barRef}
                className={`h-full w-full origin-left will-change-transform transition-colors duration-200 ${
                  isUrgent ? "bg-red-500" : "bg-amber-400"
                }`}
              />
            </div>

            <div
              style={tileStyle}
              className="mt-4 flex items-center justify-between gap-3 rounded-lg border px-3.5 py-3"
            >
              <div className="min-w-0">
                {setMeta && (
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                    {setMeta.name}
                  </p>
                )}
                <h3 className="truncate text-base font-bold text-foreground">{tile.name}</h3>
              </div>
              <span className="shrink-0 rounded-md bg-black/30 px-2.5 py-1 text-xs font-semibold text-white/90">
                Value ${tile.price ?? 0}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-lg bg-background/70 px-3.5 py-3">
              <div className="flex flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Current bid
                </span>
                <span className="text-2xl font-extrabold tabular-nums text-emerald-400">
                  ${auction.currentBid}
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Highest bidder
                </span>
                {highestBidder ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <PlayerToken color={highestBidder.color} className="size-4 shrink-0" />
                    <span className="max-w-32 truncate text-sm font-semibold text-foreground">
                      {highestBidder.id === myPlayerId ? "You" : highestBidder.name}
                    </span>
                  </div>
                ) : (
                  <span className="mt-1 text-xs text-muted-foreground">No bids yet</span>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {BID_INCREMENTS.map((inc) => {
                const nextBid = auction.currentBid + inc;
                const disabled =
                  amBankrupt ||
                  isHighestBidder ||
                  myCash < nextBid ||
                  isExpired;

                return (
                  <motion.button
                    key={inc}
                    type="button"
                    whileTap={!disabled ? { scale: 0.96 } : undefined}
                    disabled={disabled}
                    onClick={() => socket.emit("game:auction-bid", inc)}
                    className="flex flex-col items-center justify-center rounded-lg bg-primary px-3 py-2.5 text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="text-sm font-bold">+${inc}</span>
                    <span className="text-[11px] opacity-85">(${nextBid})</span>
                  </motion.button>
                );
              })}
            </div>

            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              {amBankrupt
                ? "Bankrupt players cannot bid."
                : isHighestBidder
                ? "You hold the highest bid."
                : starter
                ? `Started by ${starter.id === myPlayerId ? "you" : starter.name}. Timer extends to 5s on late bids.`
                : "Timer extends to 5s on late bids."}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
