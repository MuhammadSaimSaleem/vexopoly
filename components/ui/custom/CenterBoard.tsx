"use client";

import Image from "next/image";
import React, { useEffect, useRef, useState } from "react";
import Dice, { ROLL_DURATION, type DiceHandle, type FaceValue } from "./Dice";
import {
  Play,
  FastForward,
  Zap,
  TreePalm,
  Faucet,
  HandCoins,
  House,
  Hotel,
  Lock,
  Crown,
  AlertTriangle,
  RotateCcw,
  Bird,
  Gavel,
} from "lucide-react";
import { BAIL_COST, EASE, GameState, GO_TO_PRISON_TILE, Player, PRISON_TILE, Tile, TileKind, TILES } from "@/lib/types";
import TilePopover from "./TilePopover";
import { AirportIcon, ChestIcon, PlugIcon, QuestionIcon, TaxIcon } from "./Icons";
import naziFlag from "@/components/images/nazi-flag.png"
import { AnimatePresence, motion } from "framer-motion";
import { TOKEN_STEP_MS } from "@/lib/types";
import BoardToken, { type Direction } from "./BoardToken";
import { socket } from "@/lib/socket";
import { playSound } from "@/lib/sound";

const getTileData = (i: number): Tile => TILES[i];

const RING = 1.7;
// minmax(0, …) stops tile content from stretching a track on narrow boards.
const TRACKS = `minmax(0, ${RING}fr) repeat(9, minmax(0, 1fr)) minmax(0, ${RING}fr)`;

const isCornerIndex = (i: number) => i % 10 === 0;

type Side = "top" | "right" | "bottom" | "left";
const getSide = (i: number): Side => {
  if (i <= 10) return "top";
  if (i <= 20) return "right";
  if (i <= 30) return "bottom";
  return "left";
};

const BAND_CLASSES: Record<Side, string> = {
  top: "inset-x-0 top-0 h-[30%] rounded-md",
  right: "inset-y-0 right-0 w-[30%] rounded-md",
  bottom: "inset-x-0 bottom-0 h-[30%] rounded-md",
  left: "inset-y-0 left-0 w-[30%] rounded-md",
};

/** Maps tile index (0-39) to a (row, col) cell of the 11x11 grid (1-based). */
const getTileCell = (i: number): { row: number; col: number } => {
  let row: number, col: number;
  if (i <= 10) { row = 1; col = i + 1; }
  else if (i <= 20) { col = 11; row = i - 9; }
  else if (i <= 30) { row = 11; col = 31 - i; }
  else { col = 1; row = 41 - i; }
  return { row, col };
};

const getTileGrid = (i: number): React.CSSProperties => {
  const { row, col } = getTileCell(i);
  return { gridRow: row, gridColumn: col };
};

/* ------------------------------------------------------------------ */
/* Player token placement                                             */
/* ------------------------------------------------------------------ */

const TOTAL_FR = RING * 2 + 9;
/** Token width as a % of the board width. */
const TOKEN_PCT = 4.2;
const MAX_PER_STACK = 4;
const STACK_STEP_Y = TOKEN_PCT * 0.44;
const STACK_STEP_X = TOKEN_PCT * 0.72;

/* ------------------------------------------------------------------ */
/* Responsive sizing                                                  */
/* ------------------------------------------------------------------ */

/** At this board width (px) and above, everything renders at full size. */
const FULL_SIZE_PX = 760;
/** Below this board width there is no room for tile names. */
const COMPACT_PX = 520;

/** A px size that shrinks with the board (--u), never going below `min`. */
const fluid = (px: number, min = 0) => `max(${min}px, calc(${px}px * var(--u, 1)))`;

/** Centre of grid track n (1-11) as a % of the board size. */
const trackCenter = (n: number) => {
  const start = n === 1 ? 0 : RING + (n - 2);
  const size = n === 1 || n === 11 ? RING : 1;
  return ((start + size / 2) / TOTAL_FR) * 100;
};

const getDirection = (position: number): Direction => {
  if (position < 10) return "right";
  if (position < 20) return "down";
  if (position < 30) return "left";
  return "up";
};

const getTokenPoint = (position: number, slot: number, sharing: number, inJail = false) => {
  const { row, col } = getTileCell(position);
  const isPrison = position === PRISON_TILE;
  // Prisoners sit inside the barred cell (bottom-left of tile 10); visitors sit in "Passing by".
  const prisonDx = isPrison ? (inJail ? -1.4 : 1.7) : 0;
  const prisonDy = isPrison ? (inJail ? 2.2 : -2.6) : 0;

  if (sharing <= 1) {
    return { left: trackCenter(col) + prisonDx, top: trackCenter(row) + prisonDy };
  }

  const stacks = Math.ceil(sharing / MAX_PER_STACK);
  const stackIndex = Math.floor(slot / MAX_PER_STACK);
  const indexInStack = slot % MAX_PER_STACK;
  const countInStack = Math.min(MAX_PER_STACK, sharing - stackIndex * MAX_PER_STACK);

  const stepScale = isPrison ? 0.65 : 1;
  const dx = (stackIndex - (stacks - 1) / 2) * STACK_STEP_X * stepScale;
  const dy = (indexInStack - (countInStack - 1) / 2) * STACK_STEP_Y * stepScale;

  return { left: trackCenter(col) + prisonDx + dx, top: trackCenter(row) + prisonDy + dy };
};
/* ------------------------------------------------------------------ */
/* Small pieces                                                       */
/* ------------------------------------------------------------------ */

const PriceBadge = ({ value, text, compact }: { value?: number; text?: string; compact?: boolean }) => (
  <span
    className={`rounded-xs bg-white/20 py-0.5 text-[11px] font-bold leading-none text-white/90 whitespace-nowrap ${
      compact ? "px-0.5" : "px-1.5"
    }`}
    style={compact ? { fontSize: fluid(11, 7.5) } : undefined}
  >
    {text ?? `${value}$`}
  </span>
);

const FLAG_OFFSET: Record<string, string> = {
  pk: "40%", // white band + crescent on the left
  ps: "15%", // red triangle on the left
  kp: "30%",  // star disc sits left of centre
  cn: "0%",  // big star is top-left
  vu: "0%", // Y shape starts at the left
  rw: "100%", // sun is on the right
  ae: "20%",  // red bar on the left
};

const Flag = ({ code }: { code: string }) => (
  <Image
    src={`https://flagcdn.com/w80/${code}.png`}
    alt={code}
    width={20}
    height={20}
    unoptimized
    className="rounded-full object-cover shadow-md"
    style={{
      width: "var(--flag)",
      height: "var(--flag)",
      objectPosition: `${FLAG_OFFSET[code] ?? "50%"} 50%`,
    }}
  />
);

/* ------------------------------------------------------------------ */
/* Tile faces                                                         */
/* ------------------------------------------------------------------ */

const planeRotation = (side: Side) => {
  switch (side) {
    case "top":
      return 45;
    case "right":
      return -135;
    case "bottom":
      return -135;
    case "left":
      return -135;
  }

}

const Icon = ({ tile, side }: { tile: Tile; side: Side }) => {
  switch (tile.kind) {
    case "airport":
      return (
        <AirportIcon
          className={`h-7 w-7 text-slate-200 drop-shadow fill-sky-300 rotate-${planeRotation(side)}`}
          stroke="1"
        />
      );
    case "water": return <Faucet className="size-7 fill-sky-300 stroke-0 drop-shadow" />;
    case "power": return <Zap className="size-7 text-yellow-400 fill-yellow-400 drop-shadow" stroke="1" />;
    case "treasure": return <ChestIcon />;
    case "surprise": return <QuestionIcon />;
    case "tax": return <TaxIcon />;
    case "premium": return <PlugIcon />;
    default: return null;
  }
};

const labelColor = (k: TileKind) =>
  k === "treasure" ? "text-orange-400" : k === "surprise" ? "text-pink-400" : "text-white";

const tileBg = (t: Tile) => {
  if (t.kind === "power" || t.kind === "water") return "bg-gradient-to-br from-primary/40 to-teal-900";
  if (t.kind === "airport") return "bg-gradient-to-br from-slate-600 to-slate-800";
  return "bg-primary/40";
};

/** Content laid out as if the tile sits on the TOP edge (outer edge = top). */
const TileBody = ({
  tile,
  side,
  owned,
  compact,
}: {
  tile: Tile;
  side: Side;
  owned: boolean;
  compact: boolean;
}) => {
  // Flag on top (inner edge), price on bottom (outer edge) for every side except the top row.
  const flipped = side !== "top";
  // Price badge only for buyable tiles (properties, airports, companies).
  const buyable = tile.kind === "property" || tile.kind === "airport" || tile.kind === "power" || tile.kind === "water";
  // Once owned, keep the badge's space (so nothing shifts) but hide it.
  const price = buyable && tile.price ? (
    <span className={owned ? "invisible" : undefined}>
      <PriceBadge value={tile.price} compact={compact} />
    </span>
  ) : null;

  const label = (
    // Compact boards keep the name for screen readers only.
    <span
      key="label"
      className={compact ? "sr-only" : `text-center text-[15px] leading-4.5 ${labelColor(tile.kind)}`}
    >
      {tile.name}
    </span>
  );
  // `zoom` scales every icon, including the custom ones with fixed sizes.
  const icon = (
    <span key="icon" className="flex shrink-0" style={{ zoom: "var(--u, 1)" }}>
      <Icon tile={tile} side={side} />
    </span>
  );
  const amount = (text: string) => (
    <span
      key="amount"
      className="text-[11px] font-bold leading-none text-white/60"
      style={compact ? { fontSize: fluid(11, 7) } : undefined}
    >
      {text}
    </span>
  );

  // Order of the content, outer edge -> inner edge (matches the reference board).
  let parts: React.ReactNode[];
  switch (tile.kind) {
    case "property": parts = [label]; break;
    case "treasure": parts = [label, icon]; break;
    case "surprise": parts = [label, icon]; break;
    case "tax": parts = [label, icon, amount("%10")]; break;
    case "premium": parts = [label, amount("$75"), icon]; break;
    default: parts = [label, icon]; // airport, power, water
  }
  if (flipped) parts = [...parts].reverse();

  const middle = (
    <div
      className={`flex flex-1 flex-col items-center ${tile.flag
          ? // property: keep the name right next to the flag
          flipped ? "justify-start" : "justify-end"
          : "justify-center"
        }`}
      style={{
        // Two-line names with an icon need a tighter gap to leave room for the price.
        gap: !tile.flag && tile.name.includes(" ") ? fluid(3, 1) : fluid(8, 2),
        ...(tile.flag && (flipped ? { paddingTop: fluid(16) } : { paddingBottom: fluid(16) })),
      }}
    >
      {parts}
    </div>
  );

  const flag = tile.flag ? (
    <div
      className="absolute z-20 rounded-full"
      style={{ [flipped ? "top" : "bottom"]: "calc(var(--flag) * -0.56)" }}
    >
      {tile.flag != "de" ? (<Flag code={tile.flag} />) : (
        <Image
          src={naziFlag}
          alt=""
          width={20}
          height={20}
          unoptimized
          className="rounded-full object-cover shadow-md"
          style={{ width: "var(--flag)", height: "var(--flag)", objectPosition: '30%' }}
        />
      )}
    </div>
  ) : null;

  return (
    <div
      className="relative flex h-full w-full flex-col items-center"
      style={{ paddingBlock: fluid(10, 3) }}
    >
      {flipped ? (
        <>
          {middle}
          {price}
        </>
      ) : (
        <>
          {price}
          {middle}
        </>
      )}
      {flag}
    </div>
  );
};

const CornerBody = ({
  tile,
  vacationPool,
  showVacationCash,
  compact,
}: {
  tile: Tile;
  vacationPool: number;
  showVacationCash: boolean;
  compact: boolean;
}) => {
  // Text keeps its normal size unless the board is phone-sized.
  const small = (px: number, min: number) => (compact ? { fontSize: fluid(px, min) } : undefined);

  switch (tile.kind) {
    case "start":
      return (
        <div className="flex flex-col items-center gap-1">
          <span className="text-base sm:text-xl font-black tracking-wide text-lime-500 drop-shadow" style={small(20, 10)}>START</span>
          <FastForward className="text-lime-500 fill-lime-500" style={{ width: fluid(24, 14), height: fluid(24, 14) }} />
        </div>
      );
    case "prison":
      return (
        <div className="flex h-full w-full flex-col justify-between text-[10px] sm:text-xs text-white/70" style={small(12, 7)}>
          <span className="font-semibold flex justify-center whitespace-nowrap">Passing by</span>
          <div
            className="flex h-3/5 w-3/4 items-end justify-center rounded-sm pb-1 text-white font-semibold"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, #9fb3bd 0 4px, #5d7380 4px 7px)",
            }}
          >
            In Prison
          </div>
        </div>
      );
    case "goPrison":
      return (
        <div className="flex flex-col items-center justify-center text-white" style={{ gap: fluid(8, 2) }}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" style={{ width: fluid(32, 18), height: fluid(32, 18) }}>
            <defs>
              <mask id="skull-cutouts">
                <rect width="64" height="64" fill="#fff" />
                <circle cx="26" cy="23" r="3.8" fill="#000" />
                <circle cx="38" cy="23" r="3.8" fill="#000" />
                <path d="M32 27.5 L29.8 32 H34.2 Z" fill="#000" />
              </mask>
            </defs>

            <rect width="64" height="64" fill="#083330" />

            <g fill="#fff" mask="url(#skull-cutouts)">
              <ellipse cx="32" cy="22" rx="14" ry="13" />
              <rect x="25" y="30" width="14" height="10" rx="3" />
            </g>

            <g stroke="#fff" strokeWidth="5" strokeLinecap="round">
              <line x1="12" y1="35" x2="52" y2="58" />
              <line x1="52" y1="35" x2="12" y2="58" />
            </g>
          </svg>
          <span className="text-center text-xs font-bold leading-tight" style={small(12, 7)}>Go to prison</span>
        </div>
      );
    case "vacation":
      return (
        <div className="flex flex-col items-center gap-0.5 text-white">
          <TreePalm className="fill-emerald-500" stroke="3" style={{ width: fluid(44, 15), height: fluid(44, 15) }} />
          <span className="text-xs sm:text-sm font-bold" style={small(14, 8)}>Vacation</span>
          {showVacationCash && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={vacationPool}
                initial={{ scale: 0.85, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.18, ease: EASE }}
                style={small(11, 8)}
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums shadow-sm ${
                  vacationPool > 0
                    ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40"
                    : "bg-background/60 text-muted-foreground"
                }`}
              >
                ${vacationPool}
              </motion.span>
            </AnimatePresence>
          )}
        </div>
      );
    default:
      return null;
  }
};

function AnimatedToken({
  player,
  slot,
  sharing,
  path,
  boardSize,
  floats,
}: {
  player: Player;
  slot: number;
  sharing: number;
  path?: number[];
  boardSize: number;
  floats?: { id: number; delta: number }[];
}) {
  const [dir, setDir] = useState<Direction>(() => getDirection(player.position));
  const isMoving = Boolean(path && path.length > 1);

  const toPx = (pos: number, s: number, count: number, inJail = false) => {
    const pt = getTokenPoint(pos, s, count, inJail);
    return {
      x: (pt.left / 100) * boardSize,
      y: (pt.top / 100) * boardSize,
    };
  };

  React.useEffect(() => {
    if (!path || path.length <= 1) return;
    const timers = path.map((tileIdx, i) =>
      setTimeout(() => {
        setDir(getDirection(tileIdx));
      }, i * TOKEN_STEP_MS)
    );
    return () => timers.forEach(clearTimeout);
  }, [path]);

  const end = toPx(player.position, slot, sharing, Boolean(player.inJail));
  const endsAtPlayerPos = Boolean(path && path[path.length - 1] === player.position);

  const keyframes = isMoving
    ? path!.map((tileIdx, idx) =>
      idx === path!.length - 1 && endsAtPlayerPos ? end : toPx(tileIdx, 0, 1, false)
    )
    : null;

  return (
    <motion.div
      className="absolute left-0 top-0 will-change-transform"
      style={{
        width: `${TOKEN_PCT}%`,
        aspectRatio: "1 / 1",
        marginLeft: `${-TOKEN_PCT / 2}%`,
        marginTop: `${-TOKEN_PCT / 2}%`,
        zIndex: isMoving ? 50 : sharing - slot,
      }}
      initial={{ x: end.x, y: end.y, scale: 0 }}
      animate={
        keyframes
          ? {
            x: keyframes.map((k) => k.x),
            y: keyframes.map((k) => k.y),
            scale: 1,
          }
          : { x: end.x, y: end.y, scale: 1 }
      }
      exit={{ scale: 0, opacity: 0 }}
      transition={
        keyframes
          ? {
            x: { duration: ((path!.length - 1) * TOKEN_STEP_MS) / 1000, ease: "linear" },
            y: { duration: ((path!.length - 1) * TOKEN_STEP_MS) / 1000, ease: "linear" },
          }
          : {
            x: { type: "tween", ease: "easeInOut", duration: 0.2 },
            y: { type: "tween", ease: "easeInOut", duration: 0.2 },
            scale: { type: "spring", stiffness: 400, damping: 20 },
          }
      }
    >
      <motion.div
        className="h-full w-full"
        animate={{ y: isMoving ? -14 * Math.min(1, boardSize / FULL_SIZE_PX) : 0, scale: isMoving ? 1.15 : 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
      >
        <BoardToken
          color={player.color}
          direction={isMoving ? dir : getDirection(player.position)}
          className="size-full drop-shadow-[0_4px_4px_rgba(0,0,0,0.6)]"
        />
        {player.inJail && !isMoving && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full border border-slate-300/70"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, transparent 0 22%, rgba(203,213,225,0.75) 22% 30%)",
            }}
          />
        )}
      </motion.div>

      <AnimatePresence>
        {floats?.map((f) => (
          <motion.span
            key={f.id}
            initial={{ opacity: 0, y: 4, scale: 0.85 }}
            animate={{ opacity: [0, 1, 1, 0], y: [4, -6, -16, -24], scale: [0.85, 1, 1, 0.95] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05, times: [0, 0.15, 0.7, 1], ease: "easeOut" }}
            className={`pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 -translate-x-1/2 whitespace-nowrap font-sans text-xs font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
              f.delta > 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {f.delta > 0 ? `+$${f.delta}` : `-$${Math.abs(f.delta)}`}
          </motion.span>
        ))}
      </AnimatePresence>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Board                                                              */
/* ------------------------------------------------------------------ */

function Board({
  players = [],
  gameState,
  gameStarted,
  currentPlayerId,
  isHost,
}: {
  players?: Player[];
  gameState: GameState | null;
  gameStarted: boolean;
  currentPlayerId: string;
  isHost: boolean;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [boardSize, setBoardSize] = useState(0);

  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBoardSize(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 1 on large boards, shrinking in proportion below FULL_SIZE_PX.
  const scale = boardSize > 0 ? Math.min(1, boardSize / FULL_SIZE_PX) : 1;
  const compact = boardSize > 0 && boardSize < COMPACT_PX;
  const actionBtnBase = `flex items-center justify-center gap-2 rounded-md font-semibold tracking-wide text-white shadow-lg transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
    compact ? "min-h-9 px-3 py-1.5 text-xs" : "px-6 py-2.5 text-base"
  }`;

  const dieA = useRef<DiceHandle>(null);
  const dieB = useRef<DiceHandle>(null);
  const [rolling, setRolling] = useState(false);
  const [movePaths, setMovePaths] = useState<Record<string, number[]>>({});
  const [heldPos, setHeldPos] = useState<Record<string, number>>({});
  const [heldJail, setHeldJail] = useState<Record<string, boolean>>({});
  const [cashFloats, setCashFloats] = useState<Record<string, { id: number; delta: number }[]>>({});
  const floatIdRef = useRef(0);

  const lastRollRef = useRef<number | null>(gameState?.rollCount ?? null);
  const prevStateRef = useRef<GameState | null>(gameState);

  const vacationPool = gameState?.vacationPool ?? 0;
  const showVacationCash = Boolean(gameStarted && gameState?.settings.vacationCash);

  const prevPropCountRef = useRef<number | null>(
    gameState ? Object.keys(gameState.properties ?? {}).length : null
  );

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    const spawnFloatNow = (pid: string, delta: number) => {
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
    };

    const scheduleFloat = (pid: string, delta: number, delayMs: number) => {
      if (delayMs > 0) {
        timers.push(setTimeout(() => spawnFloatNow(pid, delta), delayMs));
      } else {
        spawnFloatNow(pid, delta);
      }
    };

    const handleRoomState = (nextState: GameState) => {
      const prevState = prevStateRef.current;
      prevStateRef.current = nextState;

      if (nextState.status === "WAITING") {
        timers.forEach(clearTimeout);
        timers.length = 0;
        setRolling(false);
        setMovePaths({});
        setHeldPos({});
        setHeldJail({});
        setCashFloats({});
        lastRollRef.current = nextState.rollCount ?? 0;
        prevPropCountRef.current = Object.keys(nextState.properties ?? {}).length;
        return;
      }

      // 1. Property purchase sound
      const propCount = Object.keys(nextState.properties ?? {}).length;
      const isPropertyPurchase =
        prevPropCountRef.current !== null && propCount > prevPropCountRef.current;
      if (isPropertyPurchase) {
        playSound("buy");
      }
      prevPropCountRef.current = propCount;

      const currentRoll = nextState.rollCount ?? 0;
      if (lastRollRef.current === null) {
        lastRollRef.current = currentRoll;
        return;
      }

      const isNewRoll = Boolean(nextState.dice && currentRoll !== lastRollRef.current);
      let rollLandingDelay = 0;

      if (isNewRoll && nextState.dice) {
        lastRollRef.current = currentRoll;

        // 2. Dice roll sound
        playSound("dice");

        const [d1, d2] = nextState.dice;
        const steps = d1 + d2;
        const rollerId = nextState.currentTurnPlayerId;
        const roller = rollerId ? nextState.players[rollerId] : undefined;
        const prevRoller = rollerId ? prevState?.players[rollerId] : undefined;

        setRolling(true);
        dieA.current?.roll(d1 as FaceValue);
        dieB.current?.roll(d2 as FaceValue);

        if (!rollerId || !roller || (prevRoller?.inJail && roller.inJail)) {
          timers.push(setTimeout(() => setRolling(false), ROLL_DURATION));
          rollLandingDelay = ROLL_DURATION;
        } else {
          const dest = roller.position;
          const prevPos =
            prevRoller?.position ??
            (roller.inJail ? dest : (dest - steps + TILES.length) % TILES.length);

          const isThirdDoubles =
            !prevRoller?.inJail &&
            roller.inJail &&
            d1 === d2 &&
            (prevState?.doublesCount ?? 0) >= 2;

          const landedTile = (prevPos + steps) % TILES.length;
          const landedGoToPrison =
            !prevRoller?.inJail &&
            roller.inJail &&
            !isThirdDoubles &&
            landedTile === GO_TO_PRISON_TILE;

          const skipsWalk = isThirdDoubles;
          const cardMoved =
            !skipsWalk &&
            dest !== landedTile &&
            (Boolean(nextState.lastCard) || landedGoToPrison);
          rollLandingDelay = skipsWalk
            ? ROLL_DURATION
            : ROLL_DURATION + steps * TOKEN_STEP_MS + (cardMoved ? 300 : 0);

          // Keep token on pre-roll tile (and prison cell state) while dice are rolling
          setHeldPos((prev) => ({ ...prev, [rollerId]: prevPos }));
          if (prevRoller?.inJail) {
            setHeldJail((prev) => ({ ...prev, [rollerId]: true }));
          }

          const landTimer = setTimeout(() => {
            setRolling(false);
            setHeldPos((prev) => {
              const next = { ...prev };
              delete next[rollerId];
              return next;
            });
            setHeldJail((prev) => {
              const next = { ...prev };
              delete next[rollerId];
              return next;
            });

            if (skipsWalk) return;

            const path = Array.from({ length: steps + 1 }, (_, i) => (prevPos + i) % TILES.length);
            setMovePaths((prev) => ({ ...prev, [rollerId]: path }));

            if (prevPos + steps >= TILES.length) {
              const stepsToStart = TILES.length - prevPos;
              timers.push(setTimeout(() => playSound("start"), stepsToStart * TOKEN_STEP_MS));
            } else if (
              cardMoved &&
              !roller.inJail &&
              nextState.lastCard?.title !== "Go back 3 steps" &&
              (dest === 0 || dest < landedTile)
            ) {
              timers.push(setTimeout(() => playSound("start"), steps * TOKEN_STEP_MS + 250));
            }

            const clearPathTimer = setTimeout(() => {
              setMovePaths((prev) => {
                const next = { ...prev };
                delete next[rollerId];
                return next;
              });
            }, steps * TOKEN_STEP_MS);

            timers.push(clearPathTimer);
          }, ROLL_DURATION);

          timers.push(landTimer);
        }
      }

      // Cash sound and floating delta above player tokens whenever money changes during play
      if (nextState.status === "PLAYING" && prevState) {
        let anyCashChanged = false;
        const delay = isNewRoll ? rollLandingDelay : 0;
        for (const [pid, pState] of Object.entries(nextState.players ?? {})) {
          const prevCash = prevState.players[pid]?.cash;
          if (prevCash !== undefined && pState.cash !== prevCash) {
            anyCashChanged = true;
            scheduleFloat(pid, pState.cash - prevCash, delay);
          }
        }

        const activeId = nextState.currentTurnPlayerId;
        const activePlayer = activeId ? nextState.players[activeId] : undefined;
        const prevActivePlayer = activeId ? prevState.players[activeId] : undefined;
        const landedPatwari =
          isNewRoll &&
          Boolean(
            activePlayer && !activePlayer.inJail && TILES[activePlayer.position]?.kind === "premium"
          );
        const wentToPrison =
          isNewRoll && Boolean(activePlayer?.inJail && !prevActivePlayer?.inJail);
        const landedCard = isNewRoll && Boolean(nextState.lastCard);
        const cardArriveDelay =
          landedCard && nextState.dice
            ? ROLL_DURATION + (nextState.dice[0] + nextState.dice[1]) * TOKEN_STEP_MS
            : 0;
        const paidBail =
          !isNewRoll &&
          Object.entries(nextState.players ?? {}).some(
            ([pid, pState]) =>
              Boolean(prevState.players[pid]?.inJail) &&
              !pState.inJail &&
              pState.cash < (prevState.players[pid]?.cash ?? pState.cash)
          );

        if (landedCard) {
          timers.push(setTimeout(() => playSound("stcard"), cardArriveDelay));
        }

        if (wentToPrison) {
          timers.push(setTimeout(() => playSound("prison"), rollLandingDelay));
        }

        if (paidBail) {
          playSound("bail");
        } else if (landedPatwari) {
          timers.push(setTimeout(() => playSound("patwari"), rollLandingDelay));
        } else if (anyCashChanged && !isPropertyPurchase) {
          if (isNewRoll && rollLandingDelay > 0) {
            timers.push(setTimeout(() => playSound("cash"), rollLandingDelay));
          } else {
            playSound("cash");
          }
        }
      }
    };

    socket.on("room:state", handleRoomState);
    return () => {
      socket.off("room:state", handleRoomState);
      timers.forEach(clearTimeout);
    };
  }, []);

  const currentTile = gameState?.currentTurnPlayerId
  ? TILES[gameState.players[gameState.currentTurnPlayerId]?.position ?? 0]
  : null;

  const isMoving = Object.keys(movePaths).length > 0;
  const isAnimating = rolling || isMoving;

  const isFinished = gameState?.status === "FINISHED";
  const isMyTurn = gameState?.currentTurnPlayerId === currentPlayerId;
  const myGamePlayer = gameState?.players[currentPlayerId];
  const isMyBankrupt = Boolean(myGamePlayer?.isBankrupt);
  const winner = gameState?.winnerId ? players.find((p) => p.id === gameState.winnerId) : undefined;
  const isInPrison = Boolean(myGamePlayer?.inJail);
  const doublesCount = gameState?.doublesCount ?? 0;
  const otherTurnIds = (gameState?.turnOrder ?? []).filter((id) => id !== currentPlayerId);
  const repeatOnVacation =
    !myGamePlayer?.onVacation &&
    otherTurnIds.length > 0 &&
    otherTurnIds.every((id) => Boolean(gameState?.players[id]?.onVacation));
  const keepsTurn = doublesCount > 0 || repeatOnVacation;

  const inDebt = (myGamePlayer?.cash ?? 0) < 0;
  const hasAuction = Boolean(gameState?.auction);

  const canRoll = !isFinished && !isMyBankrupt && !hasAuction && isMyTurn && gameState?.turnPhase === "ROLL" && !isAnimating && !inDebt;
  const canAct = !isFinished && !isMyBankrupt && !hasAuction && isMyTurn && gameState?.turnPhase === "ACTION" && !isAnimating;
  const canBuy = Boolean(currentTile?.price && (myGamePlayer?.cash ?? 0) >= currentTile.price);
  const canEndTurn = !isFinished && !isMyBankrupt && !hasAuction && isMyTurn && gameState?.turnPhase === "END_TURN" && !isAnimating;
  const showBailButton = !isFinished && !isMyBankrupt && !hasAuction && isMyTurn && gameState?.turnPhase === "ROLL" && isInPrison;
  const canPayBail = canRoll && isInPrison && (myGamePlayer?.cash ?? 0) >= BAIL_COST;

  const handleGameStart = () => {
    if (!isHost || players.length < 2) return;
    socket.emit("game:start");
    playSound("start");
  };

  const handleRoll = () => {
    if (!canRoll) return;
    socket.emit("game:roll");
  };

  const displayPlayers = players
    .filter((p) => !p.isBankrupt)
    .map((p) => ({
      ...p,
      position: heldPos[p.id] ?? p.position,
      inJail:
        p.id in heldJail
          ? heldJail[p.id]
          : p.id in heldPos || p.id in movePaths
          ? false
          : p.inJail,
    }));

  return (
    <div className="relative flex w-full min-w-0 flex-1 items-center justify-center border-0 rounded-lg font-fira xl:h-full xl:min-h-0 xl:[container-type:size]">
      <div
        ref={boardRef}
        className="relative grid aspect-square w-full max-w-[calc(100dvh-6rem)] gap-[0.5px] overflow-visible rounded-lg bg-transparent shadow-2xl xl:max-w-[min(100cqw,100cqh)]"
        style={{
          gridTemplateColumns: TRACKS,
          gridTemplateRows: TRACKS,
          "--u": scale,
          "--flag": fluid(32, 15),
        } as React.CSSProperties}
      >
        {/* Board centre */}
        <div className="relative col-start-2 col-end-11 overflow-hidden row-start-2 row-end-11 flex flex-col items-center justify-center rounded-lg bg-background bg-linear-to-b from-background via-surface-subtle to-primary-subtle">
          <div
            // Compact: dice sit in the normal flow so wrapped buttons can't run into them.
            className={compact ? "mb-2 flex justify-center" : "absolute bottom-1/2 left-1/2 flex -translate-x-1/2 justify-center"}
            style={compact ? undefined : { marginBottom: fluid(32, 22) }}
          >
            <div className="flex items-center -space-x-8" style={{ zoom: Math.max(0.5, scale) }}>
              <Dice ref={dieA} />
              <Dice ref={dieB} />
            </div>
          </div>

          {gameStarted ? (
            isFinished ? (
              <div className="flex flex-col items-center gap-3 px-3 text-center">
                <span className="flex items-center gap-2 rounded-md bg-surface-elevated px-5 py-2.5 text-base font-bold text-warning shadow-lg">
                  <Crown size={18} />
                  {winner ? `${winner.name} won the game!` : "Game over"}
                </span>
                <button
                  onClick={() => socket.emit("game:new")}
                  disabled={!isHost}
                  className={`${actionBtnBase} bg-primary hover:bg-primary-hover`}
                >
                  <RotateCcw size={16} />
                  New game
                </button>
              </div>
            ) : isMyBankrupt ? (
              <button
                disabled
                className={`${actionBtnBase} bg-destructive/40`}
              >
                <AlertTriangle size={16} />
                Bankrupt
              </button>
            ) : (
            <>
              {canAct ? (
                <div className="flex max-w-full flex-wrap items-center justify-center gap-2 px-2">
                  <button
                    onClick={() => socket.emit("game:buy")}
                    disabled={!canBuy}
                    className={`${actionBtnBase} bg-primary hover:bg-primary-hover`}
                  >
                    Buy {currentTile?.name} (${currentTile?.price})
                  </button>
                  {gameState?.settings.auction ? (
                    <button
                      onClick={() => socket.emit("game:auction")}
                      className={`${actionBtnBase} bg-amber-600 hover:bg-amber-500`}
                    >
                      <Gavel size={16} />
                      Auction
                    </button>
                  ) : keepsTurn ? (
                    <button
                      onClick={() => socket.emit("game:roll")}
                      disabled={inDebt}
                      className={`${actionBtnBase} bg-primary hover:bg-primary-hover`}
                    >
                      <Play size={16} className="fill-current" />
                      Roll dice
                    </button>
                  ) : (
                    <button
                      onClick={() => socket.emit("game:end-turn")}
                      disabled={inDebt}
                      className={`${actionBtnBase} bg-toast hover:bg-muted`}
                    >
                      End turn
                    </button>
                  )}
                </div>
              ) : canEndTurn ? (
                <button
                  onClick={() => socket.emit("game:end-turn")}
                  disabled={inDebt}
                  className={`${actionBtnBase} bg-primary hover:bg-primary-hover`}
                >
                  End turn
                </button>
              ) : (
                <div className="flex max-w-full flex-wrap items-center justify-center gap-2 px-2">
                  <button
                    onClick={handleRoll}
                    disabled={!canRoll}
                    className={`${actionBtnBase} bg-primary hover:bg-primary-hover disabled:opacity-60`}
                  >
                    <Play size={16} className="fill-current" />
                    Roll dice
                  </button>

                  {showBailButton && (
                    <>
                      <button
                        onClick={() => socket.emit("game:pay-bail")}
                        disabled={!canPayBail}
                        className={`${actionBtnBase} bg-amber-600 hover:bg-amber-500`}
                      >
                        <HandCoins size={16} />
                        Pay ${BAIL_COST} bail
                      </button>
                      {(myGamePlayer?.pardonCards?.length ?? 0) > 0 && (
                        <button
                          onClick={() => socket.emit("game:use-pardon")}
                          disabled={!canRoll}
                          className={`${actionBtnBase} bg-pink-400 text-pink-950 hover:bg-pink-300`}
                        >
                          <Bird size={16} />
                          Use pardon
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
            )
          ) : (
            <button
              onClick={handleGameStart}
              disabled={!isHost || players.length < 2}
              className={`${actionBtnBase} bg-primary hover:bg-primary-hover disabled:opacity-60`}
            >
              <Play size={16} className="fill-current" />
              Start Game
            </button>
          )}
        </div>

        {/* 40 tiles */}
        {Array.from({ length: 40 }).map((_, i) => {
          const tile = getTileData(i);
          const corner = isCornerIndex(i);
          const side = getSide(i);
          const sideways = side === "left" || side === "right";
          const angle = side === "left" ? 90 : -90;
          const ownership = gameState?.properties?.[i];
          const ownerColor = ownership ? gameState?.players[ownership.ownerId]?.color : undefined;

          return (
            <div
              key={i}
              style={{ ...getTileGrid(i), containerType: "size", ...(corner && { padding: fluid(6, 2) }) }}
              className={`relative z-10 rounded-lg ${
                corner ? "flex items-center justify-center bg-primary/30" : tileBg(tile)
              }`}
            >
              {tile.flag && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
                  <Image
                    src={tile.flag === "de" ? naziFlag : `https://flagcdn.com/w320/${tile.flag}.png`}
                    alt=""
                    aria-hidden
                    fill
                    unoptimized
                    className="h-full w-full scale-125 object-cover opacity-30 blur-xs"
                  />
                  <div className="absolute inset-0 bg-linear-to-b from-[#2d2850]/40 to-[#1f1b3a]/60" />
                </div>
              )}
              {corner ? (
                <CornerBody
                  tile={tile}
                  vacationPool={vacationPool}
                  showVacationCash={showVacationCash}
                  compact={compact}
                />
              ) : (
                <TilePopover
                  key={i}
                  tileIndex={i}
                  tile={tile}
                  side={side}
                  gameState={gameState}
                  currentPlayerId={currentPlayerId}
                  players={players}
                  isAnimating={isAnimating}
                >
                  <div
                    className="absolute"
                    style={
                      sideways
                        ? {
                            width: "100cqh",
                            height: "100cqw",
                            top: "50%",
                            left: "50%",
                            transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                          }
                        : { inset: 0 }
                    }
                  >
                    <TileBody tile={tile} side={side} owned={Boolean(ownerColor)} compact={compact} />
                  </div>
                </TilePopover>
              )}

              {/* Owner band: outside the rotated wrapper, so `side` is the real outer edge */}
              <AnimatePresence>
                {ownerColor && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: ownership?.isMortgaged ? 0.45 : 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    style={{ backgroundColor: ownerColor }}
                    className={`pointer-events-none absolute z-10 flex items-center justify-center gap-0.5 shadow-md ${
                      sideways ? "flex-col" : "flex-row"
                    } ${BAND_CLASSES[side]}`}
                  >
                    {ownership?.isMortgaged ? (
                      <Lock className="size-3.5 text-white drop-shadow" style={{ zoom: "var(--u, 1)" }} />
                    ) : ownership?.houses === 5 ? (
                      <Hotel className="size-4 shrink-0 text-black" style={{ zoom: "var(--u, 1)" }} />
                    ) : ownership && ownership.houses > 0 ? (
                      <span
                        className={`flex items-center justify-center gap-0.5 font-sans text-sm font-black leading-none text-black ${
                          sideways ? "flex-col" : "flex-row"
                        }`}
                        style={{ zoom: "var(--u, 1)" }}
                      >
                        <House className="size-4 shrink-0 text-black" />
                        <span>x{ownership.houses}</span>
                      </span>
                    ) : null}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Player tokens */}
        <div className="pointer-events-none absolute inset-0 z-30">
          <AnimatePresence>
            {boardSize > 0 &&
              displayPlayers.map((p) => {
                const sharing = displayPlayers.filter(
                  (o) =>
                    o.position === p.position &&
                    (p.position !== PRISON_TILE || Boolean(o.inJail) === Boolean(p.inJail))
                );
                const slot = sharing.findIndex((o) => o.id === p.id);
                return (
                  <AnimatedToken
                    key={p.id}
                    player={p}
                    slot={slot}
                    sharing={sharing.length}
                    path={movePaths[p.id]}
                    boardSize={boardSize}
                    floats={cashFloats[p.id]}
                  />
                );
              })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default React.memo(Board);