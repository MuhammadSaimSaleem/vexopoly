"use client";

import { useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, Bird, Check, X } from "lucide-react";
import {
  EASE,
  getPropertyGroupStyle,
  groupOwnedItems,
  PARDON_CARD_STYLE,
  Player,
  PropertyState,
  TILES,
  TradeOffer,
} from "@/lib/types";
import PlayerToken from "./PlayerToken";

interface IncomingTradeModalProps {
  open: boolean;
  trade: TradeOffer | undefined;
  fromPlayer: Player | undefined;
  toPlayer: Player | undefined;
  properties: Record<number, PropertyState>;
  executable: boolean;
  onAccept: (tradeId: string) => void;
  onDecline: (tradeId: string) => void;
  onCounter: (trade: TradeOffer) => void;
  onClose: (tradeId: string) => void;
}

export default function IncomingTradeModal({
  open,
  trade,
  fromPlayer,
  toPlayer,
  properties,
  executable,
  onAccept,
  onDecline,
  onCounter,
  onClose,
}: IncomingTradeModalProps) {
  useEffect(() => {
    if (!open || !trade) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(trade.id);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, trade, onClose]);

  const offerGroups = useMemo(() => {
    if (!trade) return [];
    const items = trade.offerProperties
      .map((idx) => ({ tileIndex: idx, tile: TILES[idx] }))
      .filter((item) => Boolean(item.tile))
      .sort((a, b) => a.tileIndex - b.tileIndex);
    return groupOwnedItems(items);
  }, [trade]);

  const requestGroups = useMemo(() => {
    if (!trade) return [];
    const items = trade.requestProperties
      .map((idx) => ({ tileIndex: idx, tile: TILES[idx] }))
      .filter((item) => Boolean(item.tile))
      .sort((a, b) => a.tileIndex - b.tileIndex);
    return groupOwnedItems(items);
  }, [trade]);

  return (
    <AnimatePresence>
      {open && trade && fromPlayer && toPlayer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => onClose(trade.id)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Incoming trade offer"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-lg bg-surface-subtle p-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => onClose(trade.id)}
              aria-label="Dismiss trade popup"
              className="absolute -right-3 -top-4 flex size-8 items-center justify-center rounded-full bg-surface-subtle text-foreground transition hover:bg-muted"
            >
              <X size={18} />
            </button>

            <h3 className="text-center text-base font-semibold text-primary-subtle-foreground">
              Trade offer from {fromPlayer.name}
            </h3>

            <div className="mt-5 flex items-stretch gap-3">
              <OfferColumn
                label="You get"
                player={fromPlayer}
                cash={trade.offerCash}
                pardons={trade.offerPardons ?? 0}
                groups={offerGroups}
                properties={properties}
              />

              <div className="flex w-8 shrink-0 justify-center rounded-full bg-linear-to-b from-primary/30 to-transparent pt-2 text-foreground">
                <ArrowLeftRight size={16} />
              </div>

              <OfferColumn
                label="You give"
                player={toPlayer}
                cash={trade.requestCash}
                pardons={trade.requestPardons ?? 0}
                groups={requestGroups}
                properties={properties}
              />
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onDecline(trade.id)}
                className="rounded-md border border-border-strong px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => onCounter(trade)}
                className="rounded-md border border-border-strong px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
              >
                Counter
              </button>
              <button
                type="button"
                disabled={!executable}
                onClick={() => onAccept(trade.id)}
                className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Check size={14} />
                Accept
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function OfferColumn({
  label,
  player,
  cash,
  pardons,
  groups,
  properties,
}: {
  label: string;
  player: Player;
  cash: number;
  pardons: number;
  groups: ReturnType<typeof groupOwnedItems<{ tileIndex: number; tile: (typeof TILES)[number] }>>;
  properties: Record<number, PropertyState>;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-3 px-1">
      <div className="flex max-w-full flex-col items-center gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <div className="flex max-w-full items-center gap-2">
          <PlayerToken color={player.color} className="size-5 shrink-0" />
          <span className="truncate text-sm font-semibold text-foreground">{player.name}</span>
        </div>
      </div>

      {cash > 0 && (
        <span className="rounded-full bg-primary px-3 py-0.5 text-sm font-semibold text-primary-foreground">
          ${cash}
        </span>
      )}

      <div className="custom-scrollbar flex max-h-44 w-full flex-col gap-2 overflow-y-auto rounded-md bg-background/60 p-1.5">
        {groups.length === 0 && pardons === 0 ? (
          <div className="py-3 text-center text-xs text-muted-foreground">
            {cash > 0 ? "No properties" : "Nothing"}
          </div>
        ) : (
          <>
            {pardons > 0 && (
              <div className="flex flex-col gap-1">
                {Array.from({ length: pardons }, (_, i) => (
                  <div
                    key={`pardon-${i}`}
                    style={{
                      backgroundColor: PARDON_CARD_STYLE.bg,
                      borderColor: PARDON_CARD_STYLE.border,
                    }}
                    className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-sm text-foreground"
                  >
                    <span className="flex items-center gap-2 truncate font-medium">
                      <Bird size={15} className="shrink-0 text-pink-300" />
                      <span className="truncate">Pardon card</span>
                    </span>
                    <span className="shrink-0 text-xs text-pink-200/80">Prison</span>
                  </div>
                ))}
              </div>
            )}
            {groups.map((group) => (
            <div key={group.key} className="flex flex-col gap-1">
              {group.items.map((item) => {
                const isMortgaged = Boolean(properties[item.tileIndex]?.isMortgaged);
                return (
                  <div
                    key={item.tileIndex}
                    style={getPropertyGroupStyle(group.key, group.color)}
                    className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-sm text-foreground"
                  >
                    <span className={`truncate font-medium ${isMortgaged ? "line-through text-muted-foreground" : ""}`}>
                      {item.tile.name}
                    </span>
                    <span className="shrink-0 text-xs text-white/80">
                      {isMortgaged ? "M" : `$${item.tile.price}`}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          </>
        )}
      </div>
    </div>
  );
}
