import { socket } from "@/lib/socket";
import {
  EASE,
  getPropertyGroupStyle,
  getSetTileIndices,
  groupOwnedItems,
  PARDON_CARD_STYLE,
  Player,
  PropertyState,
  TILES,
} from "@/lib/types";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, Bird, Building2, Send, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import PlayerToken from "./PlayerToken";

export type TradeInitialOffer = {
  offerCash: number;
  requestCash: number;
  offerProperties: number[];
  requestProperties: number[];
  offerPardons?: number;
  requestPardons?: number;
  counterTradeId?: string;
};

interface TradeModalProps {
  open: boolean;
  /** null shows the "select a player" step */
  targetId: string | null;
  currentPlayer: Player | undefined;
  /** Players that can be traded with (should not include yourself) */
  partners: Player[];
  /** Live properties map keyed by tile index */
  properties: Record<number, PropertyState>;
  /** Maximum cash each side can put into the trade */
  getMoney: (playerId: string) => number;
  /** Number of pardon cards each side currently holds */
  getPardons: (playerId: string) => number;
  initialOffer?: TradeInitialOffer | null;
  onSelect: (playerId: string) => void;
  onClose: () => void;
}

export default function TradeModal({
  open,
  targetId,
  currentPlayer,
  partners,
  properties,
  getMoney,
  getPardons,
  initialOffer,
  onSelect,
  onClose,
}: TradeModalProps) {
  const target = partners.find((p) => p.id === targetId);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && currentPlayer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={initialOffer?.counterTradeId ? "Counter trade" : "Create a trade"}
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full rounded-lg bg-surface-subtle p-4 shadow-2xl ${
              target ? "max-w-xl" : "max-w-72"
            }`}
          >
            <button
              onClick={onClose}
              aria-label="Close trade"
              className="absolute -right-3 -top-4 flex size-8 items-center justify-center rounded-full bg-surface-subtle text-foreground transition hover:bg-muted"
            >
              <X size={18} />
            </button>

            <h3 className="text-center text-base font-semibold text-primary-subtle-foreground">
              {initialOffer?.counterTradeId ? "Counter offer" : "Create a trade"}
            </h3>

            {target ? (
              // The key resets the sliders and selected properties when partner or counter target changes
              <TradeOfferForm
                key={`${target.id}-${initialOffer?.counterTradeId ?? "new"}`}
                from={currentPlayer}
                to={target}
                fromMax={getMoney(currentPlayer.id)}
                toMax={getMoney(target.id)}
                fromMaxPardons={getPardons(currentPlayer.id)}
                toMaxPardons={getPardons(target.id)}
                properties={properties}
                initialOffer={initialOffer}
                onSent={onClose}
              />
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                <p className="text-center text-sm font-semibold text-foreground">
                  Select a player to trade with:
                </p>
                {partners.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    No players available to trade with.
                  </p>
                ) : (
                  partners.map((player) => (
                    <motion.button
                      key={player.id}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onSelect(player.id)}
                      style={{
                        backgroundColor: `color-mix(in srgb, ${player.color} 18%, transparent)`,
                      }}
                      className="flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold text-foreground transition hover:brightness-125"
                    >
                      <PlayerToken color={player.color} className="size-5 shrink-0" />
                      <span className="truncate">{player.name}</span>
                    </motion.button>
                  ))
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function getTradeableProperties(properties: Record<number, PropertyState>, ownerId: string) {
  return Object.entries(properties)
    .filter(([, prop]) => prop.ownerId === ownerId)
    .map(([idxStr, prop]) => ({
      tileIndex: Number(idxStr),
      tile: TILES[Number(idxStr)],
      ...prop,
    }))
    .filter(
      (item) =>
        item.tile &&
        getSetTileIndices(item.tileIndex).every((i) => (properties[i]?.houses ?? 0) === 0)
    )
    .sort((a, b) => a.tileIndex - b.tileIndex);
}

function TradeOfferForm({
  from,
  to,
  fromMax,
  toMax,
  fromMaxPardons,
  toMaxPardons,
  properties,
  initialOffer,
  onSent,
}: {
  from: Player;
  to: Player;
  fromMax: number;
  toMax: number;
  fromMaxPardons: number;
  toMaxPardons: number;
  properties: Record<number, PropertyState>;
  initialOffer?: TradeInitialOffer | null;
  onSent: () => void;
}) {
  const [offer, setOffer] = useState(initialOffer?.offerCash ?? 0);
  const [request, setRequest] = useState(initialOffer?.requestCash ?? 0);
  const [offerProps, setOfferProps] = useState<number[]>(initialOffer?.offerProperties ?? []);
  const [requestProps, setRequestProps] = useState<number[]>(initialOffer?.requestProperties ?? []);
  const [offerPardonSlots, setOfferPardonSlots] = useState<number[]>(() =>
    Array.from({ length: initialOffer?.offerPardons ?? 0 }, (_, i) => i)
  );
  const [requestPardonSlots, setRequestPardonSlots] = useState<number[]>(() =>
    Array.from({ length: initialOffer?.requestPardons ?? 0 }, (_, i) => i)
  );

  const fromProperties = useMemo(
    () => getTradeableProperties(properties, from.id),
    [properties, from.id]
  );
  const toProperties = useMemo(
    () => getTradeableProperties(properties, to.id),
    [properties, to.id]
  );

  // Filter out properties/pardons that are no longer tradeable while modal is open
  const validOfferProps = offerProps.filter((idx) =>
    fromProperties.some((p) => p.tileIndex === idx)
  );
  const validRequestProps = requestProps.filter((idx) =>
    toProperties.some((p) => p.tileIndex === idx)
  );
  const validOfferPardonSlots = offerPardonSlots.filter((i) => i < fromMaxPardons);
  const validRequestPardonSlots = requestPardonSlots.filter((i) => i < toMaxPardons);

  // Balances can change while the modal is open
  const offerCash = Math.min(offer, Math.max(0, fromMax));
  const requestCash = Math.min(request, Math.max(0, toMax));

  const isEmpty =
    offerCash === 0 &&
    requestCash === 0 &&
    validOfferProps.length === 0 &&
    validRequestProps.length === 0 &&
    validOfferPardonSlots.length === 0 &&
    validRequestPardonSlots.length === 0;

  const toggleIndex = (
    setter: React.Dispatch<React.SetStateAction<number[]>>,
    index: number
  ) => {
    setter((prev) =>
      prev.includes(index) ? prev.filter((id) => id !== index) : [...prev, index]
    );
  };

  const handleSend = () => {
    if (isEmpty) return;
    if (initialOffer?.counterTradeId) {
      socket.emit("trade:counter", {
        tradeId: initialOffer.counterTradeId,
        offerCash,
        requestCash,
        offerProperties: validOfferProps,
        requestProperties: validRequestProps,
        offerPardons: validOfferPardonSlots.length,
        requestPardons: validRequestPardonSlots.length,
      });
    } else {
      socket.emit("trade:create", {
        toPlayerId: to.id,
        offerCash,
        requestCash,
        offerProperties: validOfferProps,
        requestProperties: validRequestProps,
        offerPardons: validOfferPardonSlots.length,
        requestPardons: validRequestPardonSlots.length,
      });
    }
    onSent();
  };

  return (
    <div className="mt-5">
      <div className="flex items-stretch gap-3">
        <TradeSide
          player={from}
          value={offerCash}
          max={Math.max(0, fromMax)}
          onChange={setOffer}
          items={fromProperties}
          selected={validOfferProps}
          onToggle={(idx) => toggleIndex(setOfferProps, idx)}
          pardonCount={fromMaxPardons}
          selectedPardons={validOfferPardonSlots}
          onTogglePardon={(slot) => toggleIndex(setOfferPardonSlots, slot)}
        />

        <div className="flex w-8 shrink-0 justify-center rounded-full bg-linear-to-b from-primary/30 to-transparent pt-2 text-foreground">
          <ArrowLeftRight size={16} />
        </div>

        <TradeSide
          player={to}
          value={requestCash}
          max={Math.max(0, toMax)}
          onChange={setRequest}
          items={toProperties}
          selected={validRequestProps}
          onToggle={(idx) => toggleIndex(setRequestProps, idx)}
          pardonCount={toMaxPardons}
          selectedPardons={validRequestPardonSlots}
          onTogglePardon={(slot) => toggleIndex(setRequestPardonSlots, slot)}
        />
      </div>

      <div className="relative mt-4 flex items-center justify-center">
        <motion.button
          whileTap={!isEmpty ? { scale: 0.97 } : undefined}
          onClick={handleSend}
          disabled={isEmpty}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send size={16} /> {initialOffer?.counterTradeId ? "Send counter" : "Send trade"}
        </motion.button>
      </div>
    </div>
  );
}

function TradeSide({
  player,
  value,
  max,
  onChange,
  items,
  selected,
  onToggle,
  pardonCount,
  selectedPardons,
  onTogglePardon,
}: {
  player: Player;
  value: number;
  max: number;
  onChange: (value: number) => void;
  items: ReturnType<typeof getTradeableProperties>;
  selected: number[];
  onToggle: (tileIndex: number) => void;
  pardonCount: number;
  selectedPardons: number[];
  onTogglePardon: (slot: number) => void;
}) {
  const groups = useMemo(() => groupOwnedItems(items), [items]);
  const pardonSlots = useMemo(
    () => Array.from({ length: pardonCount }, (_, i) => i),
    [pardonCount]
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-3 px-1">
      <div className="flex max-w-full items-center gap-2">
        <PlayerToken color={player.color} className="size-5 shrink-0" />
        <span className="truncate text-sm font-semibold text-foreground">{player.name}</span>
      </div>

      <div className="w-full">
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={`Cash from ${player.name}`}
          className="h-1 w-full cursor-pointer appearance-none rounded-full bg-primary/40 [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
        />
        <div className="flex justify-between text-xs font-semibold text-muted-foreground">
          <span>0</span>
          <span>{max}</span>
        </div>
      </div>

      <span className="-mt-2 rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold text-primary-foreground">
        {value} $
      </span>

      <div className="custom-scrollbar flex max-h-44 w-full flex-col gap-2 overflow-y-auto rounded-md bg-background/60 p-1.5">
        {groups.length === 0 && pardonSlots.length === 0 ? (
          <div className="flex items-center justify-center gap-1.5 py-3 text-xs text-muted-foreground">
            <Building2 size={13} />
            <span>No tradeable items</span>
          </div>
        ) : (
          <>
            {pardonSlots.length > 0 && (
              <div className="flex flex-col gap-1">
                {pardonSlots.map((slot) => {
                  const isSelected = selectedPardons.includes(slot);
                  return (
                    <button
                      key={`pardon-${slot}`}
                      type="button"
                      onClick={() => onTogglePardon(slot)}
                      style={{
                        backgroundColor: PARDON_CARD_STYLE.bg,
                        borderColor: PARDON_CARD_STYLE.border,
                      }}
                      className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-sm transition ${
                        isSelected
                          ? "text-foreground ring-2 ring-white/85 brightness-115"
                          : "text-foreground/90 opacity-90 hover:opacity-100 hover:brightness-110"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate font-medium">
                        <Bird size={15} className="shrink-0 text-pink-300" />
                        <span className="truncate">Pardon card</span>
                      </span>
                      <span className="shrink-0 text-xs text-pink-200/80">Prison</span>
                    </button>
                  );
                })}
              </div>
            )}
            {groups.map((group) => (
              <div key={group.key} className="flex flex-col gap-1">
                {group.items.map((item) => {
                  const isSelected = selected.includes(item.tileIndex);

                  return (
                    <button
                      key={item.tileIndex}
                      type="button"
                      onClick={() => onToggle(item.tileIndex)}
                      style={getPropertyGroupStyle(group.key, group.color)}
                      className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-sm transition ${
                        isSelected
                          ? "text-foreground ring-2 ring-white/85 brightness-115"
                          : "text-foreground/90 opacity-90 hover:opacity-100 hover:brightness-110"
                      }`}
                    >
                      <span className={`truncate font-medium ${item.isMortgaged ? "line-through text-muted-foreground" : ""}`}>
                        {item.tile.name}
                      </span>
                      <span className="shrink-0 text-xs text-white/80">
                        {item.isMortgaged ? "M" : `$${item.tile.price}`}
                      </span>
                    </button>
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
