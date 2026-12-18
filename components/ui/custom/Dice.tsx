"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { CSSProperties } from "react";

/* ---------- types ---------- */
type Mode = "idle" | "throw";
export type FaceValue = 1 | 2 | 3 | 4 | 5 | 6;

interface Theme {
  bg: string;
  c1: string;
  c2: string;
  r: string;
}

/* CSS custom properties aren't part of CSSProperties, so extend it */
type ThemeStyle = CSSProperties & Record<`--${string}`, string>;

/* ---------- themes ---------- */
export const THEMES = {
  default: { bg: "#f6f3f0", c1: "#f63330", c2: "#131210", r: "20px" },
  red: { bg: "rgba(250,0,0,0.45)", c1: "white", c2: "white", r: "30px" },
  blue: { bg: "rgba(0,0,255,0.45)", c1: "white", c2: "white", r: "20px" },
  black: { bg: "#111", c1: "#3ef", c2: "#db0", r: "20px" },
  pink: { bg: "#f69", c1: "#fe9", c2: "#ffe", r: "40px" },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof THEMES;

/* rotation that brings each face (1-6) to the front */
const PER_FACE: readonly (readonly [number, number, number])[] = [
  [-0.1, 0.3, -1],
  [-0.1, 0.6, -0.4],
  [-0.85, -0.42, 0.73],
  [-0.8, 0.3, -0.75],
  [0.3, 0.45, 0.9],
  [-0.16, 0.6, 0.18],
];

/* resting orientation before the first roll */
const IDLE_ROTATION: readonly number[] = [0.309, 0.454, 0.891];

/* each face: its 3D placement + its pip layout (the ::after + box-shadows) */
const FACES = [
  {
    name: "front",
    place: "[transform:translateZ(50px)]",
    pips: "after:w-[40px] after:h-[40px] after:[margin:-20px_0_0_-20px] after:bg-[var(--c1)]",
  },
  {
    name: "up",
    place: "[transform:rotateX(90deg)_translateZ(50px)]",
    pips: "after:w-5 after:h-5 after:[margin:-30px_0_0_-30px] after:bg-[var(--c2)] after:[box-shadow:40px_40px_var(--c2)]",
  },
  {
    name: "left",
    place: "[transform:rotateY(-90deg)_translateZ(50px)]",
    pips: "after:w-5 after:h-5 after:[margin:-40px_0_0_-40px] after:bg-[var(--c2)] after:[box-shadow:30px_30px_var(--c2),60px_60px_var(--c2)]",
  },
  {
    name: "right",
    place: "[transform:rotateY(90deg)_translateZ(50px)]",
    pips: "after:w-5 after:h-5 after:[margin:-30px_0_0_-30px] after:bg-[var(--c1)] after:[box-shadow:40px_0_var(--c1),0_40px_var(--c1),40px_40px_var(--c1)]",
  },
  {
    name: "bottom",
    place: "[transform:rotateX(-90deg)_translateZ(50px)]",
    pips: "after:w-5 after:h-5 after:[margin:-36px_0_0_-36px] after:bg-[var(--c2)] after:[box-shadow:26px_26px_var(--c2),52px_52px_var(--c2),52px_0_var(--c2),0_52px_var(--c2)]",
  },
  {
    name: "back",
    place: "[transform:rotateX(180deg)_translateZ(50px)]",
    pips: "after:w-5 after:h-5 after:[margin:-40px_0_0_-30px] after:bg-[var(--c2)] after:[box-shadow:40px_0_var(--c2),0_30px_var(--c2),40px_30px_var(--c2),0_60px_var(--c2),40px_60px_var(--c2)]",
  },
] as const;

/* shared face styling: background, border, back-white layer (::before), pip base (::after) */
const FACE_BASE = [
  "absolute box-border w-[100px] h-[100px] border-2",
  "bg-[var(--bg)] border-[color-mix(in_srgb,var(--bg),white_20%)] rounded-[var(--r)]",
  "[transform-style:preserve-3d] transition-all duration-500",
  "before:absolute before:content-[''] before:w-full before:h-full before:rounded-[var(--r)]",
  "before:bg-[color-mix(in_srgb,var(--bg),white_20%)] before:[transform:translateZ(-1px)]",
  "after:absolute after:content-[''] after:top-1/2 after:left-1/2 after:rounded-full after:[transform:translateZ(1px)]",
].join(" ");

const KEYFRAMES = `
@keyframes rotateDice {
  30%  { transform: rotate3d(1,1,1,0deg); }
  100% { transform: rotate3d(1,1,1,720deg); }
}
@keyframes throwDice {
  20% { margin-top: -100px; }
  40% { margin-top: 0; }
  60% { margin-top: -30px; }
  80% { margin-top: 0; }
  85% { margin-top: -10px; }
  90% { margin-top: 0; }
  95% { margin-top: -3px; }
  100% { margin-top: 0; }
}`;

const EASE = "cubic-bezier(0.42,1.57,0.62,0.86)";

/** Total time (ms) from calling roll() until the dice has landed and the result is reported. */
export const ROLL_DURATION = 1000;

export interface DiceHandle {
  roll: (target?: FaceValue) => FaceValue;
}

interface DiceProps {
  theme?: ThemeName;
  /** Called once the dice has finished landing. */
  onResult?: (value: FaceValue) => void;
  className?: string;
}

const Dice = forwardRef<DiceHandle, DiceProps>(function Dice(
  { theme = "default", onResult, className = "" },
  ref,
) {
  const [mode, setMode] = useState<Mode>("idle");
  const [face, setFace] = useState<FaceValue | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Random starting face. Done after mount (not in useState) to avoid a Next.js hydration mismatch.
  useEffect(() => {
    setFace((Math.floor(Math.random() * 6) + 1) as FaceValue);
  }, []);

  useImperativeHandle(ref, () => ({
    roll: (target?: FaceValue) => {
      timers.current.forEach(clearTimeout);
      const value = target ?? 1;
      setMode("idle");
      setFace(value);
      timers.current = [
        setTimeout(() => setMode("throw"), 50),
        setTimeout(() => onResultRef.current?.(value), ROLL_DURATION),
      ];
      return value;
    },
  }));

  const rotation: readonly number[] = face ? PER_FACE[face - 1] : IDLE_ROTATION;
  const animation =
    mode === "throw" ? "rotateDice 0.7s ease-in reverse, throwDice 1s linear" : "none";

  const t: Theme = THEMES[theme];
  const diceStyle: ThemeStyle = {
    "--bg": t.bg,
    "--c1": t.c1,
    "--c2": t.c2,
    "--r": t.r,
    transform: `rotate3d(${rotation.join(",")}, 180deg)`,
    transition: `0.5s ${EASE}`,
    animation,
  };

  return (
    <div className={`relative h-28 w-28 sm:h-40 sm:w-40 ${className}`}>
      <style>{KEYFRAMES}</style>

      {/* scene (200x200, scaled down on small screens) */}
      <div
        className="absolute left-1/2 top-1/2 h-50 w-50 -translate-x-1/2 -translate-y-1/2 scale-[0.58] sm:scale-[0.8]
                   before:absolute before:content-[''] before:w-[70%] before:h-[10%] before:top-[90%]
                   before:left-[15%] before:bg-black/20 before:rounded-full before:blur-[10px]"
      >
        <div
          className="absolute w-25 h-25 top-[calc(50%-50px)] left-[calc(50%-50px)] transform-3d"
          style={diceStyle}
        >
          {FACES.map((f) => (
            <div key={f.name} className={`${FACE_BASE} ${f.place} ${f.pips}`} />
          ))}
        </div>
      </div>
    </div>
  );
});

export default Dice;