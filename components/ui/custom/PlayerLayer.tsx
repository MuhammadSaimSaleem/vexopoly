"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import BoardToken, { type Direction } from "./BoardToken";

/**
 * Layer that draws every player token on top of the board and animates them.
 * Drop it inside the board's grid container (the one with `relative`):
 *   <PlayerLayer players={players} />
 *
 * Moving a token = changing its `position`. It then flies to the new tile in
 * ONE smooth arc (straight over the board), not tile by tile.
 */

export type LayerPlayer = { id: number; color: string; position: number };

const RING = 1.7; // corner tiles are 1.7fr, the rest 1fr (must match CenterBoard)
const TOTAL_FR = RING * 2 + 9;
/** Token width as a % of the board width. */
const TOKEN_PCT = 3.4;

/** Maps tile index (0-39) to a (row, col) cell of the 11x11 grid (1-based). */
const getTileCell = (i: number): { row: number; col: number } => {
  let row: number, col: number;
  if (i <= 10) { row = 1; col = i + 1; }
  else if (i <= 20) { col = 11; row = i - 9; }
  else if (i <= 30) { row = 11; col = 31 - i; }
  else { col = 1; row = 41 - i; }
  return { row, col };
};

/** Centre of grid track n (1-11) as a % of the board size. */
const trackCenter = (n: number) => {
  const start = n === 1 ? 0 : RING + (n - 2);
  const size = n === 1 || n === 11 ? RING : 1;
  return ((start + size / 2) / TOTAL_FR) * 100;
};

/** Offsets (in % of board) so several players on one tile don't sit exactly on top of each other. */
const STACK_OFFSETS: [number, number][] = [
  [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5],
  [0, 0], [-3, 0], [3, 0], [0, 3],
];

const getPoint = (position: number, slot = 0, sharing = 1) => {
  const { row, col } = getTileCell(position);
  const [dx, dy] = sharing > 1 ? STACK_OFFSETS[slot % STACK_OFFSETS.length] : [0, 0];
  return { left: trackCenter(col) + dx, top: trackCenter(row) + dy };
};

/** Direction of travel from a tile: right along the top, down the right, left along the bottom, up the left. */
const getDirection = (position: number): Direction => {
  if (position < 10) return "right";
  if (position < 20) return "down";
  if (position < 30) return "left";
  return "up";
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Distance between two tiles in % of the board. */
const tileDistance = (from: number, to: number) => {
  const a = getPoint(from);
  const b = getPoint(to);
  return Math.hypot(a.left - b.left, a.top - b.top);
};

/** Seconds a flight from one tile to another takes. Longer trips take a bit longer. */
export const getFlightDuration = (from: number, to: number) =>
  from === to ? 0.25 : clamp(0.4 + tileDistance(from, to) * 0.008, 0.4, 0.95);

function FlyingToken({
  player,
  slot,
  sharing,
}: {
  player: LayerPlayer;
  slot: number;
  sharing: number;
}) {
  const controls = useAnimationControls();
  const [positionHistory, setPositionHistory] = useState({
    current: player.position,
    previous: player.position,
  });

  if (positionHistory.current !== player.position) {
    setPositionHistory({ current: player.position, previous: positionHistory.current });
  }

  // Derive flight values from state without reading refs during render.
  const flight = useMemo(() => {
    const from = positionHistory.previous;
    const to = player.position;
    const dist = from === to ? 0 : tileDistance(from, to);
    return {
      duration: getFlightDuration(from, to),
      arc: dist === 0 ? 0 : clamp(60 + dist * 3, 60, 260), // peak height, % of the token's size
      lift: dist === 0 ? 1 : 1 + clamp(dist * 0.01, 0.08, 0.4), // token grows a bit at the peak
    };
  }, [player.position, positionHistory.previous]);

  // The arc: up and over, once per move.
  useEffect(() => {
    if (flight.arc > 0) {
      controls.start({
        y: ["0%", `-${flight.arc}%`, "0%"],
        scale: [1, flight.lift, 1],
        transition: { duration: flight.duration, times: [0, 0.5, 1], ease: ["easeOut", "easeIn"] },
      });
    }
  }, [player.position, flight, controls]);

  const { left, top } = getPoint(player.position, slot, sharing);
  const target = { left: `${left}%`, top: `${top}%` };
  const slide = { type: "tween", ease: "easeInOut", duration: flight.duration } as const;

  return (
    <motion.div
      className="absolute"
      style={{ width: `${TOKEN_PCT}%`, aspectRatio: "1 / 1", x: "-50%", y: "-50%" }}
      initial={{ ...target, scale: 0 }}
      animate={{ ...target, scale: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{
        left: slide,
        top: slide,
        scale: { type: "spring", stiffness: 400, damping: 20 },
      }}
    >
      <motion.div className="h-full w-full" initial={{ y: "0%", scale: 1 }} animate={controls}>
        <BoardToken color={player.color} direction={getDirection(player.position)} />
      </motion.div>
    </motion.div>
  );
}

export default function PlayerLayer({ players }: { players: LayerPlayer[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      <AnimatePresence>
        {players.map((p) => {
          const sharing = players.filter((o) => o.position === p.position);
          const slot = sharing.findIndex((o) => o.id === p.id);
          return <FlyingToken key={p.id} player={p} slot={slot} sharing={sharing.length} />;
        })}
      </AnimatePresence>
    </div>
  );
}