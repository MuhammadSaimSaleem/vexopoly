"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { playSound, setGameMuted as setSoundMuted } from "@/lib/sound";
import {
  Copy, Check, Send, UserX,
  MessageSquare, Users, ChevronDown, Info,
  Crown, Volume2, VolumeX, CircleHelp, X, Minimize2, Maximize2,
  KeyRound, Bot, Layers, HandCoins, Gavel,
  Lock, Landmark, Building2, Banknote, Pencil, ArrowLeftRight,
  AlertTriangle, Play, Bird, Sparkles, Gift,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Switch } from "../switch";
import CenterBoard from "./CenterBoard";
import { ROLL_DURATION } from "./Dice";
import { type CardDraw, ChatMessage, EASE, enter, GameState, getGroupKey, getPropertyGroupStyle, getRollLandingDelay, getSetTileIndices, groupOwnedItems, type HistoryEntry, PARDON_CARD_STYLE, Player, PROPERTY_SETS, RoomSettings, showErrorToast, TILES, type TradeOffer } from "@/lib/types";
import PlayerToken from "./PlayerToken";
import ColorPicker from "./ColorPicker";
import { Tooltip, TooltipContent, TooltipTrigger } from "../tooltip";
import { AnimatePresence, motion } from "framer-motion";
import { socket } from "@/lib/socket";
import { PlayerSession, usePlayer } from "@/components/contexts/PlayerContext";
import { useRouter } from "next/navigation";
import BankruptButton from "./BankruptModal";
import TradeModal, { type TradeInitialOffer } from "./TradeModal";
import IncomingTradeModal from "./IncomingTradeModal";
import WinnerModal from "./WinnerModal";
import AuctionModal from "./AuctionModal";

const MAX_PLAYERS_LIMIT = 8;
const MIN_PLAYERS_LIMIT = 2;

/* ------------------------------------------------------------------ */
/* Animation helpers                                                  */
/* ------------------------------------------------------------------ */


/** Cross-fades/pops between two states of an icon or label (e.g. mute / unmute). */
function SwapIcon({
  swapKey,
  children,
}: {
  swapKey: string | number | boolean;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={String(swapKey)}
        className="flex items-center gap-1.5"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.7 }}
        transition={{ duration: 0.12 }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}


/** One row of the settings panel: icon + title/description on the left, control on the right. */
function SettingRow({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className="flex items-center justify-between gap-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex w-5 shrink-0 items-center justify-center text-muted-foreground">
          {icon}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium leading-tight">{title}</span>
          <span className="mt-0.5 text-xs leading-tight text-muted-foreground">{description}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </motion.div>
  );
}

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-center text-sm font-semibold text-primary-subtle-foreground">
    {children}
  </h3>
);

export default function MonopolyBoard({ roomId }: { roomId: string }) {
  const { session, isLoaded, clearSession } = usePlayer();
  const router = useRouter();
  const toastedRef = useRef(false);
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!isLoaded || session) return;

    if (!toastedRef.current) {
      toastedRef.current = true;
      showErrorToast("ROOM_NOT_FOUND");
    }

    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [isLoaded, session]);

  useEffect(() => {
    if (isLoaded && !session && secondsLeft === 0) {
      router.replace("/");
    }
  }, [isLoaded, session, secondsLeft, router]);

  if (!isLoaded) {
    return (
      <div className="flex h-full w-full items-center justify-center font-sans text-muted-foreground">
        Loading game...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex h-full w-full items-center justify-center font-sans text-foreground">
        <div className="flex flex-col items-center gap-2 rounded-lg bg-toast p-6 text-center">
          <h2 className="text-lg font-bold text-red-400">Room not found</h2>
          <p className="text-xs text-muted-foreground">
            This room does not exist or your session has expired.
          </p>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Redirecting in {secondsLeft}s...
          </p>
        </div>
      </div>
    );
  }

  return (
    <MonopolyBoardInner
      roomId={roomId.toUpperCase()}
      session={session}
      clearSession={clearSession}
    />
  );
}

function MonopolyBoardInner({
  roomId,
  session,
  clearSession
}: {
  roomId: string;
  session: PlayerSession;
  clearSession: () => void;
}) {
  const router = useRouter();

  const [chatMessage, setChatMessage] = useState("");

  // Players (max 8). The first player is the local user (the host).
  const [players, setPlayers] = useState<Player[]>([])
  const currentPlayer = players.find((p) => p.id === session.playerId) ?? players[0];
  const isHost = currentPlayer?.isHost;

  // UI states
  const [gameState, setGameState] = useState<GameState | null>(null);
  const settings = gameState?.settings;
  const gameStarted = gameState?.status === "PLAYING" || gameState?.status === "FINISHED";
  const gameFinished = gameState?.status === "FINISHED";
  const amBankrupt = Boolean(gameState?.players[session.playerId]?.isBankrupt);

  const [gameMuted, setGameMuted] = useState(false);
  const [chatMuted, setChatMuted] = useState(false);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeTab, setActiveTab] = useState<"trades" | "properties">("properties");
  const [bankruptModalOpen, setBankruptModalOpen] = useState(false);
  const [winnerDismissed, setWinnerDismissed] = useState(false);
  const [dismissedTradeIds, setDismissedTradeIds] = useState<string[]>([]);
  // Trade modal: null = closed, targetId null = "select a player" step
  const [trade, setTrade] = useState<{
    targetId: string | null;
    initialOffer?: TradeInitialOffer;
  } | null>(null);

  const myProperties = useMemo(
    () =>
      Object.entries(gameState?.properties ?? {})
        .filter(([, prop]) => prop.ownerId === session.playerId)
        .map(([tileIdx, prop]) => ({
          tileIndex: Number(tileIdx),
          tile: TILES[Number(tileIdx)],
          ...prop,
        }))
        .filter((p) => p.tile)
        .sort((a, b) => a.tileIndex - b.tileIndex),
    [gameState?.properties, session.playerId]
  );

  const propertyGroups = useMemo(() => groupOwnedItems(myProperties), [myProperties]);
  const myPardonCards = gameState?.players[session.playerId]?.pardonCards ?? [];

  const [displayedCash, setDisplayedCash] = useState<Record<string, number>>({});
  const [displayedHistory, setDisplayedHistory] = useState<HistoryEntry[]>([]);
  const [visibleCard, setVisibleCard] = useState<CardDraw | null>(null);
  const seenCardIdRef = useRef<string | null>(null);
  const cardDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mergedPlayers = useMemo(
    () =>
      players.map((p) => ({
        ...p,
        color: gameState?.players[p.id]?.color ?? p.color,
        position: gameState?.players[p.id]?.position ?? p.position,
        cash: displayedCash[p.id] ?? gameState?.players[p.id]?.cash ?? settings?.startingCash ?? 1500,
        inJail: gameState?.players[p.id]?.inJail ?? false,
        jailTurns: gameState?.players[p.id]?.jailTurns ?? 0,
        isBankrupt: gameState?.players[p.id]?.isBankrupt ?? false,
      })),
    [players, displayedCash, gameState?.players, settings?.startingCash]
  );

  const orderedPlayers = [...mergedPlayers].sort((a, b) => {
    if (a.isBankrupt !== b.isBankrupt) return a.isBankrupt ? 1 : -1;
    const order = gameState?.turnOrder;
    if (!order?.length) return 0;

    const idxA = order.indexOf(a.id);
    const idxB = order.indexOf(b.id);
    return (idxA === -1 ? Infinity : idxA) - (idxB === -1 ? Infinity : idxB);
  });

  const [now, setNow] = useState(() => Date.now());
  const hasDisconnected = players.some((p) => !p.isConnected);

  useEffect(() => {
    if (!hasDisconnected) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [hasDisconnected]);

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chatListRef = useRef<HTMLDivElement | null>(null);

  // Who is currently creating a trade: { [fromPlayerId]: { targetId } }
  const [tradeDrafts, setTradeDrafts] = useState<Record<string, { targetId: string | null }>>({});
  const [cashFloats, setCashFloats] = useState<Record<string, { id: number; delta: number }[]>>({});
  const floatIdRef = useRef(0);
  const prevCashRef = useRef<Record<string, number> | null>(null);
  const prevStateRef = useRef<GameState | null>(null);
  const latestStateRef = useRef<GameState | null>(null);
  const lastRollRef = useRef<number | null>(null);
  const pendingRollsRef = useRef(0);

  // Chat socket
  useEffect(() => {
    if (!session) return;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const applyDelayedState = (state: GameState) => {
      const prevCashMap = prevCashRef.current;
      const nextCashMap: Record<string, number> = {};
      for (const [pid, pState] of Object.entries(state.players ?? {})) {
        nextCashMap[pid] = pState.cash;
        const prevCash = prevCashMap?.[pid];
        if (state.status === "PLAYING" && prevCash !== undefined && pState.cash !== prevCash) {
          const delta = pState.cash - prevCash;
          const id = ++floatIdRef.current;
          setCashFloats((prev) => ({
            ...prev,
            [pid]: [...(prev[pid] ?? []), { id, delta }],
          }));
          timers.push(
            setTimeout(() => {
              setCashFloats((prev) => {
                const list = prev[pid]?.filter((f) => f.id !== id) ?? [];
                if (list.length === 0) {
                  const next = { ...prev };
                  delete next[pid];
                  return next;
                }
                return { ...prev, [pid]: list };
              });
            }, 1100)
          );
        }
      }
      prevCashRef.current = nextCashMap;
      setDisplayedCash(nextCashMap);
      setDisplayedHistory(state.history ?? []);

      if (state.lastCard && state.lastCard.id !== seenCardIdRef.current) {
        seenCardIdRef.current = state.lastCard.id;
        setVisibleCard(state.lastCard);
        if (cardDismissTimerRef.current) clearTimeout(cardDismissTimerRef.current);
        cardDismissTimerRef.current = setTimeout(() => {
          setVisibleCard(null);
          cardDismissTimerRef.current = null;
        }, 5000);
      }
    };

    socket.connect();

    console.log(roomId);

    socket.emit('room:join', {
      roomId,
      playerId: session.playerId,
      token: session.token,
    });

    socket.on('room:players', (updatedPlayers) => {
      setPlayers(updatedPlayers);
    })

    socket.on("room:state", (state: GameState) => {
      setGameState(state);
      const prevState = prevStateRef.current;
      prevStateRef.current = state;
      latestStateRef.current = state;

      if (state.status === "WAITING") {
        timers.forEach(clearTimeout);
        timers.length = 0;
        if (cardDismissTimerRef.current) {
          clearTimeout(cardDismissTimerRef.current);
          cardDismissTimerRef.current = null;
        }
        seenCardIdRef.current = null;
        setVisibleCard(null);
        pendingRollsRef.current = 0;
        lastRollRef.current = state.rollCount ?? 0;
        setWinnerDismissed(false);
        setDismissedTradeIds([]);
        setTrade(null);
        setCashFloats({});
        applyDelayedState(state);
        return;
      }

      const currentRoll = state.rollCount ?? 0;
      if (lastRollRef.current === null) {
        lastRollRef.current = currentRoll;
        applyDelayedState(state);
        return;
      }

      const isNewRoll = Boolean(state.dice && currentRoll !== lastRollRef.current);
      if (isNewRoll) {
        lastRollRef.current = currentRoll;
        const delay = getRollLandingDelay(prevState, state, ROLL_DURATION);
        pendingRollsRef.current += 1;
        timers.push(
          setTimeout(() => {
            pendingRollsRef.current = Math.max(0, pendingRollsRef.current - 1);
            if (pendingRollsRef.current === 0 && latestStateRef.current) {
              applyDelayedState(latestStateRef.current);
            }
          }, delay)
        );
        return;
      }

      if (pendingRollsRef.current === 0) {
        applyDelayedState(state);
      }
    });

    socket.on("chat:message", (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on("chat:history", (history: ChatMessage[]) => {
      setMessages(history);
    });

    socket.on("trade:drafts", setTradeDrafts);

    socket.on("error:trade", (err: { message?: string } | undefined) => {
      showErrorToast("TRADE_ERROR", err?.message ? new Error(err.message) : undefined);
    });

    socket.on("error:auth", () => {
      clearSession();
    });

    socket.on("error:color", () => {
      showErrorToast("COLOR_TAKEN");
    });

    socket.on("room:kicked", () => {
      clearSession();
      router.push("/"); 
    });

    return () => {
      socket.off("room:kicked");
      socket.off("room:players");
      socket.off("room:state");
      socket.off("chat:message");
      socket.off("chat:history");
      socket.off("trade:drafts");
      socket.off("error:trade");
      socket.off("error:auth");
      socket.off("error:color");
      socket.disconnect();
      timers.forEach(clearTimeout);
      if (cardDismissTimerRef.current) {
        clearTimeout(cardDismissTimerRef.current);
        cardDismissTimerRef.current = null;
      }
    };
  }, [roomId, session, clearSession, router]);

  useEffect(() => {
    setSoundMuted(gameMuted);
  }, [gameMuted]);

  useEffect(() => {
    const el = chatListRef.current;
    if (!el || chatMinimized) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, chatMinimized]);

  // Chat header height: the card collapses down to exactly this when minimized
  const chatHeaderRef = useRef<HTMLDivElement | null>(null);
  const [chatHeaderH, setChatHeaderH] = useState(44);
  useEffect(() => {
    const el = chatHeaderRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setChatHeaderH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shareUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/game-room/${roomId}`;

  useEffect(() => {
    return () => {
      if (copyTimeout.current) clearTimeout(copyTimeout.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback for insecure contexts / denied clipboard permission
      const el = document.createElement("textarea");
      el.value = shareUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    if (copyTimeout.current) clearTimeout(copyTimeout.current);
    copyTimeout.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleSendMessage = () => {
    const text = chatMessage.trim();
    if (!text) return;
    socket.emit("chat:message", text);
    setChatMessage("");
  };

  const closeTrade = () => setTrade(null);
  const tradePartners = mergedPlayers.filter(
    (p) => p.id !== session.playerId && p.isConnected && !p.isBankrupt
  );

  const myTrades = useMemo(
    () =>
      (gameState?.trades ?? []).filter(
        (t) => t.fromPlayerId === session.playerId || t.toPlayerId === session.playerId
      ),
    [gameState?.trades, session.playerId]
  );

  const incomingTradePopup = useMemo(
    () =>
      myTrades.find(
        (t) => t.toPlayerId === session.playerId && !dismissedTradeIds.includes(t.id)
      ),
    [myTrades, session.playerId, dismissedTradeIds]
  );

  const dismissTradePopup = (tradeId: string) => {
    setDismissedTradeIds((prev) => (prev.includes(tradeId) ? prev : [...prev, tradeId]));
  };

  const isTradeExecutable = (t: TradeOffer) => {
    const fromP = gameState?.players[t.fromPlayerId];
    const toP = gameState?.players[t.toPlayerId];
    if (!fromP || !toP) return false;
    if (fromP.cash < t.offerCash || toP.cash < t.requestCash) return false;
    if (
      (fromP.pardonCards?.length ?? 0) < (t.offerPardons ?? 0) ||
      (toP.pardonCards?.length ?? 0) < (t.requestPardons ?? 0)
    ) {
      return false;
    }
    const props = gameState?.properties ?? {};
    const validProps = (list: number[], ownerId: string) =>
      list.every(
        (idx) =>
          props[idx]?.ownerId === ownerId &&
          getSetTileIndices(idx).every((i) => (props[i]?.houses ?? 0) === 0)
      );
    return validProps(t.offerProperties, t.fromPlayerId) && validProps(t.requestProperties, t.toPlayerId);
  };

  // If the selected partner disconnects or leaves, go back to the player list
  if (trade?.targetId && !tradePartners.some((p) => p.id === trade.targetId)) {
    setTrade({ targetId: null });
  }

  // Tell the room when I start, change or stop creating a trade
  const isDrafting = gameStarted && !gameFinished && !amBankrupt && trade !== null;
  const draftTargetId = trade?.targetId ?? null;

  useEffect(() => {
    socket.emit("trade:draft", isDrafting ? { targetId: draftTargetId } : null);
  }, [isDrafting, draftTargetId]);

  // My own banner comes from local state; everyone else's comes from the server
  const tradeBanners = gameStarted
    ? players.flatMap((p) => {
        const draft = p.id === session.playerId ? trade : tradeDrafts[p.id];
        if (!draft || !p.isConnected) return [];
        const target = players.find((t) => t.id === draft.targetId);
        return [{ from: p, target }];
      })
    : [];

  const handleKick = (id: string) => {
    if (!isHost || id === currentPlayer?.id) return;
    socket.emit("room:kick", id);
  };

  const handleTrade = (id: string) => {
    if (id === currentPlayer.id || amBankrupt || gameFinished) return;
    setTrade({ targetId: id });
  };

  const updateSetting = <K extends keyof RoomSettings>(
    key: K,
    value: RoomSettings[K]
  ) => {
    if (!isHost) return;
    socket.emit("room:update-settings", { [key]: value });
  };

  // Colour picker for "Change appearance"
  const [pickerOpen, setPickerOpen] = useState(false);

  const handleColorChange = (color: string) => {
    socket.emit("player:color", color);
  };

  // Max players options: 4–8, but never below the current number of players
  const maxPlayerOptions = Array.from(
    { length: MAX_PLAYERS_LIMIT - MIN_PLAYERS_LIMIT + 1 },
    (_, i) => i + MIN_PLAYERS_LIMIT
  );

  const prevTurnIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (gameState?.status !== "PLAYING") {
      prevTurnIdRef.current = null;
      return;
    }

    const turnId = gameState.currentTurnPlayerId;
    const prevTurnId = prevTurnIdRef.current;

    if (
      prevTurnId !== undefined &&
      turnId !== prevTurnId &&
      turnId === session.playerId
    ) {
      playSound("turn");
    }

    prevTurnIdRef.current = turnId;
  }, [gameState?.status, gameState?.currentTurnPlayerId, session.playerId]);

  const prevFinishedRef = useRef(false);
  useEffect(() => {
    if (gameFinished && !prevFinishedRef.current) {
      playSound("start");
    }
    prevFinishedRef.current = gameFinished;
  }, [gameFinished]);

  const winner = gameState?.winnerId
    ? mergedPlayers.find((p) => p.id === gameState.winnerId)
    : undefined;
  const winnerPropsCount = gameState?.winnerId
    ? Object.values(gameState.properties ?? {}).filter((p) => p.ownerId === gameState.winnerId).length
    : 0;

  return (
    // Below xl everything is one scrolling column: the sidebar wrappers use `contents`,
    // so their panels can be ordered around the board. From xl it is three columns.
    <div className="dark flex h-full w-full flex-col gap-3 overflow-y-auto overflow-x-hidden text-foreground font-sans xl:flex-row xl:gap-4 xl:overflow-hidden">

      {/* LEFT SIDEBAR */}
      <div className="contents xl:flex xl:w-[27%] xl:min-w-0 xl:flex-col xl:gap-4">
        {/* Header / Logo */}
        <motion.div {...enter(0)} className="order-1 flex shrink-0 items-center justify-between px-1 xl:order-none">
          <div className="flex flex-col">
            <h1 className="text-3xl font-black leading-none tracking-wider uppercase">
              <span className="text-foreground">MONO</span>
              <span className="text-chart-2">POLY</span>
            </h1>
            <span className="mt-1 text-[10px] text-muted-foreground font-semibold tracking-widest uppercase">
              Created by Vex.
            </span>
          </div>
          <div className="flex items-center gap-4 text-muted-foreground bg-primary/70 py-3 px-4 rounded-lg">

            <Tooltip>
              <TooltipTrigger onClick={() => setGameMuted((m) => !m)}>
                <SwapIcon swapKey={gameMuted}>
                  {gameMuted ? (
                    <VolumeX size={18} className="cursor-pointer text-foreground hover:text-foreground transition" />
                  ) : (
                    <Volume2 size={18} className="cursor-pointer hover:text-foreground transition" />
                  )}
                </SwapIcon>
              </TooltipTrigger>
              <TooltipContent>
                <p>{gameMuted ? "Unmute Game" : "Mute Game"}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger onClick={() => setInfoOpen((o) => !o)}>
                <CircleHelp
                  size={18}
                  className={`cursor-pointer hover:text-foreground transition ${infoOpen ? "text-foreground" : ""}`}
                />
              </TooltipTrigger>
              <TooltipContent>
                <p>{infoOpen ? "Hide Info" : "Info"}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </motion.div>

        {/* Info panel (toggled by the help button) */}
        <AnimatePresence initial={false}>
          {infoOpen && (
            <motion.div
              key="info-panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="order-2 shrink-0 overflow-hidden rounded-lg xl:order-none"
            >
              <div className="relative bg-surface-subtle p-4 text-xs leading-relaxed text-muted-foreground">
                <button
                  onClick={() => setInfoOpen(false)}
                  className="absolute right-2 top-2 text-muted-foreground transition hover:text-foreground"
                  aria-label="Close info"
                >
                  <X size={14} />
                </button>
                <p className="pr-5">
                  Share the room link with friends to invite them. The host can tweak the game settings
                  and rules before starting, and can remove other players from the room.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Share Section */}
        <motion.div {...enter(0.05)} className="order-4 flex shrink-0 flex-col gap-3 rounded-lg bg-surface-subtle p-4 xl:order-none">
          <div className="flex items-center justify-center gap-2 text-sm font-semibold text-primary-subtle-foreground">
            <Info size={16} />
            <span>Share this game</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-md bg-background px-3 py-2.5 text-sm text-foreground outline-none"
            />

            <Tooltip>
              <TooltipTrigger
                render={
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={handleCopy}
                    className="flex shrink-0 items-center gap-1.5 rounded-md bg-surface-elevated px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                  />
                }
              >
                <SwapIcon swapKey={copied}>
                  {copied ? (
                    <>
                      <Check size={14} className="text-chart-2" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy
                    </>
                  )}
                </SwapIcon>
              </TooltipTrigger>
              <TooltipContent>
                <p>{copied ? "Copied!" : "Copy"}</p>
              </TooltipContent>
            </Tooltip>

          </div>
        </motion.div>

        {/* History (only once the game has started) */}
        <AnimatePresence initial={false}>
          {gameStarted && (
            <motion.div
              key="history-panel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="order-7 flex h-48 shrink-0 flex-col gap-3 rounded-lg bg-surface-subtle p-4 xl:order-none xl:h-[30%]"
            >
              <SectionTitle>History</SectionTitle>
              <div className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <AnimatePresence mode="popLayout">
                  {!displayedHistory.length ? (
                    <motion.p
                      key="history-empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="text-center text-xs text-muted-foreground"
                    >
                      No actions yet.
                    </motion.p>
                  ) : (
                    displayedHistory.map((item) => {
                      const color =
                        mergedPlayers.find((p) => p.id === item.playerId)?.color ?? "#888888";

                      return (
                        <motion.div
                          key={item.id}
                          layout="position"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.4, ease: "easeOut" }}
                          className="mb-2.5 flex items-center justify-center gap-1 text-xs leading-snug last:mb-0"
                        >
                          <span className="shrink-0 font-semibold" style={{ color }}>
                            {item.playerName}
                          </span>
                          <span className="text-muted-foreground">{item.text}</span>
                        </motion.div>
                      );
                    })
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chat Section */}
        {/* The wrapper takes whatever space is left under the other panels; the card inside
            animates between that full height and just its header. */}
        <motion.div
          {...enter(0.1)}
          className={`relative order-8 shrink-0 xl:order-none xl:h-auto xl:min-h-0 xl:flex-1 ${chatMinimized ? "h-11" : "h-80"}`}
        >
        <motion.div
          initial={false}
          animate={{ height: chatMinimized ? chatHeaderH : "100%" }}
          transition={{ duration: 0.3, ease: EASE }}
          className="absolute inset-x-0 top-0 flex flex-col overflow-hidden rounded-lg bg-surface-subtle"
        >
          <div
            ref={chatHeaderRef}
            className="relative flex shrink-0 items-center justify-center p-3 text-sm font-semibold text-primary-subtle-foreground"
          >
            <div className="absolute left-3 flex items-center gap-3 text-muted-foreground">
              <Tooltip>
                <TooltipTrigger onClick={() => setChatMuted((m) => !m)}>
                  <SwapIcon swapKey={chatMuted}>
                    {chatMuted ? (
                      <VolumeX size={14} className="cursor-pointer text-foreground hover:text-foreground transition" />
                    ) : (
                      <Volume2 size={14} className="cursor-pointer hover:text-foreground transition" />
                    )}
                  </SwapIcon>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{chatMuted ? "Unmute Chat" : "Mute Chat"}</p>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger onClick={() => setChatMinimized((m) => !m)}>
                  <SwapIcon swapKey={chatMinimized}>
                    {chatMinimized ? (
                      <Maximize2 size={14} className="cursor-pointer hover:text-foreground transition" />
                    ) : (
                      <Minimize2 size={14} className="cursor-pointer hover:text-foreground transition" />
                    )}
                  </SwapIcon>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{chatMinimized ? "Expand" : "Minimize"}</p>
                </TooltipContent>
              </Tooltip>
            </div>
            Chat
          </div>

            <motion.div
              className="flex min-h-0 flex-1 flex-col"
              initial={false}
              animate={{ opacity: chatMinimized ? 0 : 1 }}
              transition={{ duration: chatMinimized ? 0.3 : 0.3, delay: chatMinimized ? 0 : 0.1 }}
              inert={chatMinimized}
            >
              <div ref={chatListRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3">
                {messages.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <MessageSquare size={14} /> No messages yet
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 py-1">
                    {messages.map((m) => {
                      const authorColor =
                        mergedPlayers.find((p) => p.name === m.author)?.color ?? "#888888";

                      return (
                        <motion.div
                          key={m.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, ease: EASE }}
                          className="text-sm leading-snug"
                        >
                          <span className="font-semibold" style={{ color: authorColor }}>
                            {m.author}:{" "}
                          </span>
                          <span className="wrap-break-word text-foreground">{m.text}</span>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 p-3">
                <input
                  type="text"
                  placeholder="Say something..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSendMessage();
                  }}
                  className="w-full min-w-0 rounded-lg bg-background px-4 py-3 text-base xl:text-sm outline-none transition focus:ring-1 focus:ring-chart-2"
                />

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <motion.button
                        whileHover={chatMessage.trim() ? { scale: 1.08 } : undefined}
                        whileTap={chatMessage.trim() ? { scale: 0.88 } : undefined}
                        onClick={handleSendMessage}
                        disabled={!chatMessage.trim()}
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    }
                  >
                    <Send size={16} />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Send Message</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </motion.div>
        </motion.div>
        </motion.div>
      </div>

      {/* CENTER BOARD AREA */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: EASE, delay: 0.05 }}
        className="order-3 flex w-full min-w-0 shrink-0 items-center justify-center xl:order-none xl:w-auto xl:flex-1 xl:shrink"
      >
        <CenterBoard
          players={mergedPlayers}
          gameState={gameState}
          gameStarted={gameStarted}
          currentPlayerId={session.playerId}
          isHost={!!isHost}
        />
      </motion.div>

      {/* RIGHT SIDEBAR */}
      <div className="contents xl:flex xl:w-[27%] xl:min-w-0 xl:flex-col xl:gap-4">

        {/* Players */}
        <motion.div {...enter(0.1)} className="relative order-5 flex shrink-0 flex-col gap-2 bg-surface-subtle p-2 rounded-lg xl:order-none">
          <div className="flex flex-col gap-2">
            <AnimatePresence initial={false} mode="popLayout">
            {orderedPlayers.map((player) => {
              const isYou = player.id === currentPlayer?.id;
              const isTurn = gameStarted && gameState?.currentTurnPlayerId === player.id;
              const isReconnecting = !player.isConnected && !!player.disconnectExpiresAt;
              return (
                <motion.div
                  key={player.id}
                  layout="position"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className={`relative flex flex-wrap items-center justify-between gap-2 rounded-md py-3 pl-5 pr-4 transition-opacity ${
                    player.isBankrupt ? "opacity-50" : ""
                  }`}
                >
                  {isTurn && (
                    // Shared layoutId: the arrow glides from the previous player's row to this one.
                    // The outer span handles that travel, the inner one the idle nudge.
                    <motion.span
                      layoutId="turn-arrow"
                      transition={{ type: "spring", stiffness: 350, damping: 32 }}
                      aria-label="Current turn"
                      role="img"
                      className="absolute left-0.5 top-1/2 z-10 -mt-1.5 flex"
                    >
                      <motion.span
                        animate={{ x: [0, 3, 0] }}
                        transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                        className="flex"
                        style={{ color: player.color }}
                      >
                        <Play size={12} fill="currentColor" />
                      </motion.span>
                    </motion.span>
                  )}
                  <div className="flex min-w-0 items-center gap-2">
                    <PlayerToken color={player.color} className="size-8 shrink-0" />
                    <span className="truncate text-sm font-medium">{player.name}</span>
                    {player.isHost && (
                      <Tooltip>
                        <TooltipTrigger>
                          <span className="flex shrink-0 items-center gap-1 rounded-md bg-surface-elevated px-2 py-1 text-xs font-semibold text-warning cursor-text">
                            <Crown size={12} />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Room Host</p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                    {isYou && (
                      <span className="shrink-0 rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">
                        You
                      </span>
                    )}
                    {gameStarted && player.isBankrupt && (
                      <span className="shrink-0 rounded-md bg-destructive/20 px-2 py-1 text-xs font-semibold text-destructive">
                        Bankrupt
                      </span>
                    )}
                    {gameStarted && !player.isBankrupt && player.inJail && (
                      <Tooltip>
                        <TooltipTrigger>
                          <span className="flex shrink-0 items-center gap-1 rounded-md bg-destructive/20 p-2 text-xs font-semibold text-destructive">
                            <Lock size={13} />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>
                            In Prison ({player.jailTurns ?? 0}/2 turns)
                            {settings?.noRentInPrison ? " · Not collecting rent" : ""}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    )}
                    {isReconnecting && (() => {
                      const secs = Math.max(0, Math.ceil((player.disconnectExpiresAt! - now) / 1000));
                      const mins = Math.floor(secs / 60);
                      const rem = String(secs % 60).padStart(2, "0");
                      return (
                        <span className="shrink-0 rounded-md px-1 text-xs font-semibold text-red-400">
                          Reconnecting... {mins}:{rem}
                        </span>
                      );
                    })()}
                  </div>
            
                  {isReconnecting ? null : (
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                      {gameStarted && !player.isBankrupt && (
                        <span
                          className={`relative rounded-md bg-background px-2 py-1 text-xs font-semibold tabular-nums ${
                            player.cash < 0
                              ? "text-red-400"
                              : player.cash === 0
                              ? "text-zinc-400"
                              : "text-emerald-400"
                          }`}
                        >
                          <AnimatePresence>
                            {cashFloats[player.id]?.map((f) => (
                              <motion.span
                                key={f.id}
                                initial={{ opacity: 0, x: 4 }}
                                animate={{ opacity: [0, 1, 1, 0], x: [4, -4, -10, -16] }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 1.05, times: [0, 0.15, 0.7, 1], ease: "easeOut" }}
                                className={`pointer-events-none absolute right-full top-1/2 mr-1.5 -translate-y-1/2 whitespace-nowrap text-xs font-extrabold ${
                                  f.delta > 0 ? "text-emerald-400" : "text-red-400"
                                }`}
                              >
                                {f.delta > 0 ? `+$${f.delta}` : `-$${Math.abs(f.delta)}`}
                              </motion.span>
                            ))}
                          </AnimatePresence>
                          {player.cash < 0 ? `-$${Math.abs(player.cash)}` : `$${player.cash}`}
                        </span>
                      )}

                      {isYou ? (
                        <>
                          <motion.button
                            data-color-picker-trigger
                            whileTap={{ scale: 0.95 }}
                            onClick={() => setPickerOpen((o) => !o)}
                            className="flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            <Pencil size={12} /> Change color
                          </motion.button>

                          {gameStarted && !gameFinished && !player.isBankrupt && <BankruptButton />}

                          <AnimatePresence>
                            {pickerOpen && (
                              <motion.div
                                key="color-picker"
                                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                transition={{ duration: 0.15, ease: EASE }}
                                style={{ transformOrigin: "top right" }}
                                className="pointer-events-none absolute inset-0 z-50 *:pointer-events-auto"
                              >
                                <ColorPicker
                                  value={player.color}
                                  onChange={handleColorChange}
                                  onClose={() => setPickerOpen(false)}
                                />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </>
                      ) : (
                        <>
                          {gameStarted && !gameFinished && !player.isBankrupt && !amBankrupt && (
                            <motion.button
                              whileTap={{ scale: 0.95 }}
                              onClick={() => handleTrade(player.id)}
                              className="flex items-center gap-1.5 rounded-md border border-border-strong px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                            >
                              <ArrowLeftRight size={12} /> Trade
                            </motion.button>
                          )}
                          {isHost && !gameStarted && (
                            <motion.button
                              whileTap={{ scale: 0.95 }}
                              onClick={() => handleKick(player.id)}
                              className="flex items-center gap-1.5 rounded-md border border-border-strong px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                            >
                              <UserX size={12} /> Kick
                            </motion.button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>
          <AnimatePresence initial={false}>
            {tradeBanners.map(({ from, target }, i) => {
              const isMine = from.id === session.playerId;

              return (
                <motion.div
                  key={`trade-banner-${from.id}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: i === 0 ? 49 : 36 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className={i === 0 ? "pt-2" : "pt-1"}>
                    <div className={i === 0 ? "border-t-1 border-border-subtle pt-2" : ""}>
                      <div className="flex h-8 items-center justify-between gap-2 rounded-lg bg-surface-subtle px-4 text-xs text-muted-foreground">
                        <span className="min-w-0 truncate">
                          {!isMine && (
                            <>
                              <span className="font-semibold text-foreground">{from.name}</span> is{" "}
                            </>
                          )}
                          {target ? (
                            <>
                              {isMine ? "Trading" : "trading"} with{" "}
                              <span className="font-semibold text-foreground">
                                {target.id === session.playerId ? "you" : target.name}
                              </span>
                            </>
                          ) : isMine ? "Creating a trade..." : "creating a trade..."}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {/* Settings / Trades & Properties panel */}
        <motion.div
          {...enter(0.15)}
          className="custom-scrollbar order-6 shrink-0 rounded-lg bg-surface-subtle p-4 xl:order-none xl:min-h-0 xl:flex-1 xl:shrink xl:overflow-y-auto xl:p-5"
        >
          {!gameStarted ? (
            <div className="mt-2 flex flex-col gap-5">
              {/* Game Settings */}
              <SectionTitle>Game settings</SectionTitle>

              <SettingRow
                icon={<Users size={18} />}
                title="Maximum players"
                description="How many players can join the game"
              >
                <DropdownMenu>
                  <DropdownMenuTrigger
                    disabled={!isHost}
                    className="flex items-center gap-2 rounded-md bg-background px-3 py-1.5 text-sm transition hover:border-chart-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {settings?.maxPlayers} <ChevronDown size={14} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    sideOffset={5}
                    className="bg-black min-w-13 flex items-center justify-center"
                  >
                    <DropdownMenuGroup>
                      {maxPlayerOptions.map((n) => {
                        const isDisabled = n < players.length || !isHost;
                        return (
                          <DropdownMenuItem
                            key={n}
                            disabled={isDisabled}
                            onClick={() => !isDisabled && updateSetting("maxPlayers", n)}
                            className="text-white justify-center cursor-pointer px-4 data-disabled:opacity-40 data-disabled:cursor-not-allowed"
                          >
                            {n}
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SettingRow>

              <SettingRow
                icon={<KeyRound size={18} />}
                title="Private room"
                description="Private rooms can be accessed using the room URL only"
              >
                <Switch disabled={!isHost} checked={settings?.privateRoom ?? true} onCheckedChange={(checked) => updateSetting("privateRoom", checked)} />
              </SettingRow>

              <SettingRow
                icon={<Bot size={18} />}
                title={
                  <span className="flex items-center gap-2">
                    Allow bots to join
                    <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground">
                      Coming Soon
                    </span>
                  </span>
                }
                description="Bots will join the game based on availability"
              >
                <Switch disabled={true} checked={settings?.allowBots ?? false} onCheckedChange={(checked) => updateSetting("allowBots", checked)} />
              </SettingRow>

              {/* Gameplay Rules Section */}
              <div className="flex flex-col gap-5 border-t border-border-subtle pt-5">
                <SectionTitle>Gameplay rules</SectionTitle>

                <SettingRow
                  icon={<Layers size={18} />}
                  title="x2 rent on full-set properties"
                  description="If a player owns a full property set, the base rent payment will be doubled"
                >
                  <Switch disabled={!isHost} checked={settings?.x2Rent ?? false} onCheckedChange={(checked) => updateSetting("x2Rent", checked)} />
                </SettingRow>

                <SettingRow
                  icon={<HandCoins size={18} />}
                  title="Vacation cash"
                  description="If a player lands on Vacation, all collected money from taxes and bank payments will be earned"
                >
                  <Switch disabled={!isHost} checked={settings?.vacationCash ?? false} onCheckedChange={(checked) => updateSetting("vacationCash", checked)} />
                </SettingRow>

                <SettingRow
                  icon={<Gavel size={18} />}
                  title="Auction"
                  description="If someone skips purchasing the property landed on, it will be sold to the highest bidder"
                >
                  <Switch disabled={!isHost} checked={settings?.auction ?? false} onCheckedChange={(checked) => updateSetting("auction", checked)} />
                </SettingRow>

                <SettingRow
                  icon={<Lock size={18} />}
                  title="Don't collect rent while in prison"
                  description="Rent will not be collected when landing on properties whose owners are in prison"
                >
                  <Switch disabled={!isHost} checked={settings?.noRentInPrison ?? false} onCheckedChange={(checked) => updateSetting("noRentInPrison", checked)} />
                </SettingRow>

                <SettingRow
                  icon={<Landmark size={18} />}
                  title="Mortgage"
                  description="Mortgage properties to earn 50% of their cost, but you won't get paid rent when players land on them"
                >
                  <Switch disabled={!isHost} checked={settings?.mortgage ?? false} onCheckedChange={(checked) => updateSetting("mortgage", checked)} />
                </SettingRow>

                <SettingRow
                  icon={<Building2 size={18} />}
                  title="Even build"
                  description="Houses and hotels must be built up and sold off evenly within a property set"
                >
                  <Switch disabled={!isHost} checked={settings?.evenBuild ?? true} onCheckedChange={(checked) => updateSetting("evenBuild", checked)} />
                </SettingRow>

                <SettingRow
                  icon={<Banknote size={18} />}
                  title="Starting cash"
                  description="Adjust how much money players start the game with"
                >
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      disabled={!isHost}
                      className="flex items-center gap-1.5 rounded-md bg-black px-3 py-1.5 text-sm transition hover:border-chart-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ${settings?.startingCash ?? 1500} <ChevronDown size={14} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="bg-black min-w-24"
                    >
                      <DropdownMenuGroup>
                        {[500, 1000, 1500, 2000, 2500, 3000].map((amount) => (
                          <DropdownMenuItem
                            key={amount}
                            disabled={!isHost}
                            onClick={() => updateSetting("startingCash", amount)}
                            className="text-white justify-center"
                          >
                            ${amount}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SettingRow>
              </div>
            </div>
          ) : (
            <>
              {/* Trade & Properties Tabs */}
              <motion.div
                {...enter(0.15)}
                className="flex h-full min-h-48 flex-col gap-3 xl:min-h-0"
              >
                <div className="grid grid-cols-2 gap-1 rounded-md bg-background p-1">
                  {(["trades", "properties"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`rounded-sm py-1.5 text-xs font-semibold capitalize transition ${
                        activeTab === tab
                          ? "bg-surface-elevated text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab === "trades"
                        ? myTrades.length > 0
                          ? `Trades (${myTrades.length})`
                          : "Trades"
                        : `Properties (${myProperties.length + myPardonCards.length})`}
                    </button>
                  ))}
                </div>

                <div className="custom-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
                  {activeTab === "trades" ? (
                    myTrades.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                        <ArrowLeftRight size={15} />
                        <span>No active trades</span>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {myTrades.map((t) => {
                          const isIncoming = t.toPlayerId === session.playerId;
                          const fromP = mergedPlayers.find((p) => p.id === t.fromPlayerId);
                          const toP = mergedPlayers.find((p) => p.id === t.toPlayerId);
                          const executable = isTradeExecutable(t);

                          const renderSide = (cash: number, propIndices: number[], pardons = 0) => (
                            <div className="flex flex-col gap-1">
                              {cash > 0 && (
                                <span className="text-xs font-semibold text-emerald-400">
                                  ${cash}
                                </span>
                              )}
                              {Array.from({ length: pardons }, (_, i) => (
                                <span
                                  key={`pardon-${i}`}
                                  style={{
                                    backgroundColor: PARDON_CARD_STYLE.bg,
                                    borderColor: PARDON_CARD_STYLE.border,
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[11px] text-foreground"
                                >
                                  <Bird size={12} className="shrink-0 text-pink-300" />
                                  <span className="truncate">Pardon card</span>
                                </span>
                              ))}
                              {propIndices.map((idx) => {
                                const tile = TILES[idx];
                                if (!tile) return null;
                                const groupKey = getGroupKey(tile);
                                const setColor = groupKey ? PROPERTY_SETS[groupKey].color : "#64748B";
                                const isMortgaged = Boolean(gameState?.properties?.[idx]?.isMortgaged);
                                return (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1.5 rounded bg-surface-subtle px-1.5 py-0.5 text-[11px]"
                                  >
                                    <span
                                      className="size-1.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: setColor }}
                                    />
                                    <span className={`truncate ${isMortgaged ? "line-through text-muted-foreground" : ""}`}>
                                      {tile.name}
                                    </span>
                                  </span>
                                );
                              })}
                              {cash === 0 && propIndices.length === 0 && pardons === 0 && (
                                <span className="text-[11px] text-muted-foreground">Nothing</span>
                              )}
                            </div>
                          );

                          return (
                            <div
                              key={t.id}
                              className="flex flex-col gap-2 rounded-md border border-border-strong bg-background p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {fromP && <PlayerToken color={fromP.color} className="size-4 shrink-0" />}
                                  <span className="truncate font-semibold">
                                    {isIncoming ? fromP?.name ?? "Player" : "You"}
                                  </span>
                                  <ArrowLeftRight size={11} className="shrink-0 text-muted-foreground" />
                                  {toP && <PlayerToken color={toP.color} className="size-4 shrink-0" />}
                                  <span className="truncate font-semibold">
                                    {isIncoming ? "You" : toP?.name ?? "Player"}
                                  </span>
                                </div>
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    isIncoming
                                      ? "bg-primary/25 text-primary-subtle-foreground"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {isIncoming ? "Incoming" : "Outgoing"}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2 rounded bg-surface-subtle/60 p-2">
                                <div className="flex flex-col gap-1">
                                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {isIncoming ? "You get" : "You give"}
                                  </span>
                                  {renderSide(t.offerCash, t.offerProperties, t.offerPardons ?? 0)}
                                </div>
                                <div className="flex flex-col gap-1">
                                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                    {isIncoming ? "You give" : "You get"}
                                  </span>
                                  {renderSide(t.requestCash, t.requestProperties, t.requestPardons ?? 0)}
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-1.5">
                                {isIncoming ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => socket.emit("trade:decline", t.id)}
                                      className="rounded border border-border-strong px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:bg-muted"
                                    >
                                      Decline
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setTrade({
                                          targetId: t.fromPlayerId,
                                          initialOffer: {
                                            offerCash: t.requestCash,
                                            requestCash: t.offerCash,
                                            offerProperties: t.requestProperties,
                                            requestProperties: t.offerProperties,
                                            offerPardons: t.requestPardons ?? 0,
                                            requestPardons: t.offerPardons ?? 0,
                                            counterTradeId: t.id,
                                          },
                                        })
                                      }
                                      className="rounded border border-border-strong px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:bg-muted"
                                    >
                                      Counter
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!executable}
                                      onClick={() => socket.emit("trade:accept", t.id)}
                                      className="rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
                                    >
                                      Accept
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => socket.emit("trade:decline", t.id)}
                                    className="rounded border border-border-strong px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:bg-muted"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : myProperties.length === 0 && myPardonCards.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                      <Building2 size={15} />
                      <span>No properties owned yet</span>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {myPardonCards.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                              <span
                                className="size-2 shrink-0 rounded-full border border-white/20"
                                style={{ backgroundColor: PARDON_CARD_STYLE.hex }}
                              />
                              <span>Pardon cards</span>
                            </span>
                            <span>{myPardonCards.length}/2</span>
                          </div>

                          {myPardonCards.map((deck, idx) => {
                            const canUsePardon =
                              gameStarted &&
                              !gameFinished &&
                              !amBankrupt &&
                              gameState?.currentTurnPlayerId === session.playerId &&
                              gameState?.turnPhase === "ROLL" &&
                              Boolean(gameState?.players[session.playerId]?.inJail);

                            return (
                              <div
                                key={`${deck}-${idx}`}
                                style={{
                                  backgroundColor: PARDON_CARD_STYLE.bg,
                                  borderColor: PARDON_CARD_STYLE.border,
                                }}
                                className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs text-foreground"
                              >
                                <span className="flex items-center gap-2 truncate font-medium">
                                  <Bird size={15} className="shrink-0 text-pink-300" />
                                  <span className="truncate">Pardon card</span>
                                </span>
                                {canUsePardon ? (
                                  <button
                                    type="button"
                                    onClick={() => socket.emit("game:use-pardon")}
                                    className="shrink-0 rounded bg-pink-400 px-2 py-0.5 text-[11px] font-semibold text-pink-950 transition hover:bg-pink-300"
                                  >
                                    Use
                                  </button>
                                ) : (
                                  <span className="shrink-0 text-pink-200/80">
                                    Get out of Prison
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {propertyGroups.map((group) => {
                        const rowStyle = getPropertyGroupStyle(group.key, group.color);

                        return (
                          <div key={group.key} className="flex flex-col gap-1">
                            <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-muted-foreground">
                              <span className="flex items-center gap-1.5">
                                <span
                                  className="size-2 shrink-0 rounded-full border border-white/20"
                                  style={{ backgroundColor: group.color }}
                                />
                                <span>{group.label}</span>
                              </span>
                              <span>
                                {group.items.length}/{group.total}
                              </span>
                            </div>

                            {group.items.map(({ tile, houses, isMortgaged }) => (
                              <div
                                key={tile.name}
                                style={rowStyle}
                                className="flex items-center justify-between rounded-md border px-3 py-2 text-xs"
                              >
                                <span
                                  className={`truncate font-medium ${
                                    isMortgaged ? "text-muted-foreground line-through" : ""
                                  }`}
                                >
                                  {tile.name}
                                </span>
                                <span className="shrink-0 text-white/80">
                                  {isMortgaged
                                    ? "Mortgaged"
                                    : houses === 5
                                    ? "Hotel"
                                    : houses > 0
                                    ? `${houses}H`
                                    : `$${tile.price}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            </>
          )}
        </motion.div>
      </div>
      <AnimatePresence>
        {bankruptModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setBankruptModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-lg border border-border-strong bg-surface-subtle p-5 shadow-2xl"
            >
              <div className="flex items-center gap-2.5 text-orange-500">
                <AlertTriangle size={20} />
                <h3 className="text-base font-bold text-foreground">Declare Bankruptcy?</h3>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                You will forfeit the match, lose all your properties, and be removed from the turn order. This action cannot be undone.
              </p>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  onClick={() => setBankruptModalOpen(false)}
                  className="rounded-md border border-border-strong px-3.5 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setBankruptModalOpen(false);
                    socket.emit("game:bankrupt");
                  }}
                  className="rounded-md bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-700"
                >
                  Confirm Bankrupt
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <TradeModal
        open={gameStarted && !gameFinished && !amBankrupt && trade !== null}
        targetId={trade?.targetId ?? null}
        currentPlayer={mergedPlayers.find((p) => p.id === session.playerId)}
        partners={tradePartners}
        properties={gameState?.properties ?? {}}
        getMoney={(id) => gameState?.players[id]?.cash ?? settings?.startingCash ?? 1500}
        getPardons={(id) => gameState?.players[id]?.pardonCards?.length ?? 0}
        initialOffer={trade?.initialOffer ?? null}
        onSelect={(id) => setTrade({ targetId: id })}
        onClose={closeTrade}
      />
      <IncomingTradeModal
        open={
          gameStarted &&
          !gameFinished &&
          !amBankrupt &&
          trade === null &&
          Boolean(incomingTradePopup)
        }
        trade={incomingTradePopup}
        fromPlayer={mergedPlayers.find((p) => p.id === incomingTradePopup?.fromPlayerId)}
        toPlayer={mergedPlayers.find((p) => p.id === session.playerId)}
        properties={gameState?.properties ?? {}}
        executable={incomingTradePopup ? isTradeExecutable(incomingTradePopup) : false}
        onAccept={(tradeId) => socket.emit("trade:accept", tradeId)}
        onDecline={(tradeId) => socket.emit("trade:decline", tradeId)}
        onCounter={(t) => {
          dismissTradePopup(t.id);
          setTrade({
            targetId: t.fromPlayerId,
            initialOffer: {
              offerCash: t.requestCash,
              requestCash: t.offerCash,
              offerProperties: t.requestProperties,
              requestProperties: t.offerProperties,
              offerPardons: t.requestPardons ?? 0,
              requestPardons: t.offerPardons ?? 0,
              counterTradeId: t.id,
            },
          });
        }}
        onClose={dismissTradePopup}
      />
      <AnimatePresence>
        {visibleCard && (
          <motion.div
            key={visibleCard.id}
            initial={{ opacity: 0, y: -18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.94 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="pointer-events-none fixed inset-x-0 top-5 z-40 flex justify-center px-4"
          >
            <div
              style={
                visibleCard.title === "Pardon card"
                  ? {
                      backgroundColor: PARDON_CARD_STYLE.bg,
                      borderColor: PARDON_CARD_STYLE.border,
                    }
                  : undefined
              }
              className={`pointer-events-auto relative flex w-full max-w-sm items-start gap-3 rounded-xl border p-4 shadow-2xl backdrop-blur-md ${
                visibleCard.title === "Pardon card"
                  ? "text-foreground"
                  : visibleCard.deck === "treasure"
                  ? "border-amber-400/50 bg-surface-subtle/95 text-foreground"
                  : "border-sky-400/50 bg-surface-subtle/95 text-foreground"
              }`}
            >
              <div
                className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg ${
                  visibleCard.title === "Pardon card"
                    ? "bg-pink-400/25 text-pink-300"
                    : visibleCard.deck === "treasure"
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-sky-500/20 text-sky-300"
                }`}
              >
                {visibleCard.title === "Pardon card" ? (
                  <Bird size={20} />
                ) : visibleCard.deck === "treasure" ? (
                  <Gift size={20} />
                ) : (
                  <Sparkles size={20} />
                )}
              </div>
              <div className="min-w-0 flex-1 pr-5">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <span>{visibleCard.deck === "treasure" ? "Treasure" : "Surprise"}</span>
                  <span>•</span>
                  <span className="truncate">{visibleCard.playerName}</span>
                </div>
                <h4 className="mt-0.5 text-sm font-bold text-foreground">
                  {visibleCard.title}
                </h4>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {visibleCard.description}
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss card"
                onClick={() => {
                  if (cardDismissTimerRef.current) {
                    clearTimeout(cardDismissTimerRef.current);
                    cardDismissTimerRef.current = null;
                  }
                  setVisibleCard(null);
                }}
                className="absolute right-2.5 top-2.5 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <WinnerModal
        open={gameFinished && !winnerDismissed}
        winner={winner}
        isMe={winner?.id === session.playerId}
        isHost={Boolean(isHost)}
        propertiesCount={winnerPropsCount}
        onNewGame={() => socket.emit("game:new")}
        onClose={() => setWinnerDismissed(true)}
        onLeave={() => {
          clearSession();
          router.push("/");
        }}
      />
      <AuctionModal
        auction={gameFinished ? null : gameState?.auction}
        players={mergedPlayers}
        myPlayerId={session.playerId}
        myCash={gameState?.players[session.playerId]?.cash ?? 0}
        amBankrupt={amBankrupt}
      />
    </div>
  );
}