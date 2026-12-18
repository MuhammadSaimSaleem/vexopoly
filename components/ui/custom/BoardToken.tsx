"use client";

import React from "react";
import { motion } from "framer-motion";

export type Direction = "right" | "down" | "left" | "up";

const BODY_R = 16.5;
const EYE_R = 4.7;
const PUPIL_R = 2.1;

/**
 * Eye coordinates per direction (40x40 viewBox, body centered at 20,20).
 * Eyes sit inside the body rim, arranged perpendicular to travel direction.
 * Eye order tracks left/right anatomically so 90° turns rotate smoothly.
 */
const LOOK: Record<
  Direction,
  {
    eyes: [{ x: number; y: number }, { x: number; y: number }];
    px: number;
    py: number;
  }
> = {
  right: { eyes: [{ x: 27, y: 13.8 }, { x: 27, y: 26.2 }], px: 2, py: 0 },
  down: { eyes: [{ x: 26.2, y: 27 }, { x: 13.8, y: 27 }], px: 0, py: 2 },
  left: { eyes: [{ x: 13, y: 26.2 }, { x: 13, y: 13.8 }], px: -2, py: 0 },
  up: { eyes: [{ x: 13.8, y: 13 }, { x: 26.2, y: 13 }], px: 0, py: -2 },
};

const move = { type: "spring", stiffness: 260, damping: 22 } as const;

export default function BoardToken({
  color,
  direction,
  className = "h-full w-full",
}: {
  color: string;
  direction: Direction;
  className?: string;
}) {
  const { eyes, px, py } = LOOK[direction];

  return (
    <svg
      viewBox="0 0 40 40"
      className={`block rounded-full ${className}`}
      aria-hidden
    >
      <circle cx="20" cy="20" r={BODY_R} fill={color} />
      <circle
        cx="20"
        cy="20"
        r={BODY_R - 0.75}
        fill="none"
        stroke="rgba(0,0,0,0.28)"
        strokeWidth="1.5"
      />

      {eyes.map((eye, i) => (
        <motion.circle
          key={`socket-${i}`}
          r={EYE_R + 1.1}
          fill="rgba(0,0,0,0.16)"
          initial={false}
          animate={{ cx: eye.x, cy: eye.y }}
          transition={move}
        />
      ))}

      {eyes.map((eye, i) => (
        <motion.circle
          key={`eye-${i}`}
          r={EYE_R}
          fill="#fff"
          initial={false}
          animate={{ cx: eye.x, cy: eye.y }}
          transition={move}
        />
      ))}

      {eyes.map((eye, i) => (
        <motion.circle
          key={`pupil-${i}`}
          r={PUPIL_R}
          fill="#111"
          initial={false}
          animate={{ cx: eye.x + px, cy: eye.y + py }}
          transition={move}
        />
      ))}
    </svg>
  );
}