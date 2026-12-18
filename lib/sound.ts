type SoundName =
  | "bail"
  | "buy"
  | "cash"
  | "dice"
  | "join"
  | "patwari"
  | "pay"
  | "prison"
  | "start"
  | "stcard"
  | "turn";

const FILES: Record<SoundName, string> = {
  bail: "/sounds/bail.mp3",
  buy: "/sounds/buy.mp3",
  cash: "/sounds/cash.mp3",
  dice: "/sounds/dice.mp3",
  join: "/sounds/join.mp3",
  patwari: "/sounds/patwari.mp3",
  pay: "/sounds/pay.mp3",
  prison: "/sounds/prison.mp3",
  start: "/sounds/start.mp3",
  stcard: "/sounds/STcard.mp3",
  turn: "/sounds/turn.mp3",
};

let ctx: AudioContext | null = null;
let muted = false;
const cache: Partial<Record<SoundName, Promise<AudioBuffer>>> = {};

export function setGameMuted(value: boolean) {
  muted = value;
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

// Unlock AudioContext on the first click or keypress so socket-triggered sounds work
if (typeof window !== "undefined") {
  const unlock = () => {
    const ac = getCtx();
    if (ac?.state === "suspended") ac.resume().catch(() => {});
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

function loadSound(name: SoundName, ac: AudioContext) {
  if (!cache[name]) {
    cache[name] = fetch(FILES[name])
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${FILES[name]}`);
        return res.arrayBuffer();
      })
      .then((arr) => ac.decodeAudioData(arr))
      .catch((err) => {
        delete cache[name];
        throw err;
      });
  }
  return cache[name];
}

export async function playSound(name: SoundName, volume = 0.7) {
  if (muted) return;
  const ac = getCtx();
  if (!ac) return;

  try {
    if (ac.state === "suspended") await ac.resume();
    const buf = await loadSound(name, ac);
    if (muted) return;

    const src = ac.createBufferSource();
    const gain = ac.createGain();
    src.buffer = buf;
    gain.gain.value = volume;
    src.connect(gain).connect(ac.destination);
    src.start();
  } catch (err) {
    console.error(`[sound] Failed to play "${name}":`, err);
  }
}