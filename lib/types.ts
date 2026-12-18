import { toast } from "sonner";

export type PropertySetKey = "rw" | "ps" | "kp" | "de" | "oceania" | "ee" | "ae" | "pk";

export const PROPERTY_SETS: Record<PropertySetKey, { name: string; color: string; housePrice: number }> = {
  rw: { name: "Rwanda", color: "#D4AF37", housePrice: 50 },
  ps: { name: "Palestine", color: "#86EFAC", housePrice: 50 },
  kp: { name: "North Korea", color: "#1E3A8A", housePrice: 100 },
  de: { name: "Nazi", color: "#DC2626", housePrice: 100 },
  oceania: { name: "Oceania", color: "#38BDF8", housePrice: 150 },
  ee: { name: "Estonia", color: "#2563EB", housePrice: 150 },
  ae: { name: "UAE", color: "#09090B", housePrice: 200 },
  pk: { name: "Pakistan", color: "#16A34A", housePrice: 200 },
};

const OCEANIA_FLAGS = new Set(["vu", "pg", "fm"]);

export function getGroupKey(tile: Tile): PropertySetKey | null {
  if (tile.kind !== "property" || !tile.flag) return null;
  if (OCEANIA_FLAGS.has(tile.flag)) return "oceania";
  return tile.flag in PROPERTY_SETS ? (tile.flag as PropertySetKey) : null;
}

export function getSetTileIndices(tileIdx: number): number[] {
  const tile = TILES[tileIdx];
  if (!tile) return [];
  const key = getGroupKey(tile);
  if (!key) return [];
  return TILES.reduce<number[]>((acc, t, idx) => {
    if (getGroupKey(t) === key) acc.push(idx);
    return acc;
  }, []);
}

export const getHousePrice = (tile: Tile): number => {
  const key = getGroupKey(tile);
  return key ? PROPERTY_SETS[key].housePrice : 0;
};

export function getPropertyGroupStyle(groupKey: string, color: string) {
  if (groupKey === "ae") {
    return {
      backgroundColor: "#09090B",
      borderColor: "rgba(255, 255, 255, 0.16)",
    };
  }
  if (groupKey === "kp") {
    return {
      backgroundColor: "color-mix(in srgb, #1E3A8A 50%, var(--background))",
      borderColor: "color-mix(in srgb, #3B82F6 40%, transparent)",
    };
  }
  return {
    backgroundColor: `color-mix(in srgb, ${color} 24%, var(--background))`,
    borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
  };
}

export function groupOwnedItems<T extends { tileIndex: number; tile: Tile }>(items: T[]) {
  const propertyKeys: PropertySetKey[] = ["rw", "ps", "kp", "de", "oceania", "ee", "ae", "pk"];
  const groups: Array<{
    key: string;
    label: string;
    color: string;
    total: number;
    items: T[];
  }> = [];

  for (const key of propertyKeys) {
    const groupItems = items.filter((p) => getGroupKey(p.tile) === key);
    if (groupItems.length > 0) {
      groups.push({
        key,
        label: PROPERTY_SETS[key].name,
        color: PROPERTY_SETS[key].color,
        total: TILES.filter((t) => getGroupKey(t) === key).length,
        items: groupItems,
      });
    }
  }

  const airports = items.filter((p) => p.tile.kind === "airport");
  if (airports.length > 0) {
    groups.push({
      key: "airport",
      label: "Airports",
      color: "#64748B",
      total: TILES.filter((t) => t.kind === "airport").length,
      items: airports,
    });
  }

  const companies = items.filter((p) => p.tile.kind === "power" || p.tile.kind === "water");
  if (companies.length > 0) {
    groups.push({
      key: "company",
      label: "Companies",
      color: "#0D9488",
      total: TILES.filter((t) => t.kind === "power" || t.kind === "water").length,
      items: companies,
    });
  }

  return groups;
}

export const getDowngradeRefund = (tile: Tile): number => Math.floor(getHousePrice(tile) / 2);
export const getMortgageValue = (tile: Tile): number => Math.floor((tile.price ?? 0) * 0.5);
export const getUnmortgageCost = (tile: Tile): number => Math.round((tile.price ?? 0) * 0.55);
export const getSellValue = (tile: Tile): number => Math.floor((tile.price ?? 0) * 0.5);

export type TileKind =
  | "start" | "prison" | "goPrison" | "vacation"
  | "property" | "airport" | "water" | "power"
  | "treasure" | "surprise" | "tax" | "premium";

export interface Tile {
  name: string;
  kind: TileKind;
  price?: number;
  flag?: string;
  rent?: number;
  oneHouse?: number;
  twoHouse?: number;
  threeHouse?: number;
  fourHouse?: number;
  hotel?: number;
  oneAirport?: number;
  twoAirport?: number;
  threeAirport?: number;
  fourAirport?: number;
}

const p = (name: string, price: number, flag: string, rent: number, oneHouse: number, twoHouse: number, threeHouse: number, fourHouse: number, hotel: number): Tile => ({ name, kind: "property", price, flag, rent, oneHouse, twoHouse, threeHouse, fourHouse, hotel });
const airport = (name: string): Tile => ({ name, kind: "airport", price: 200, oneAirport: 25, twoAirport: 50, threeAirport: 100, fourAirport: 200 });

export const TILES: Tile[] = [
  // top row (0-10)
  { name: "Start", kind: "start"},
  p("Rubavu", 60, "rw", 2, 10, 30, 90, 160, 250),
  { name: "Treasure", kind: "treasure" },
  p("Kigali", 80, "rw", 6, 30, 90, 270, 400, 550),
  { name: "Earnings Tax", kind: "tax", price: undefined },
  airport("FI Airport"),
  p("Tel Aviv", 100, "ps", 6, 30, 90, 270, 400, 550),
  p("Gaza", 110, "ps", 8, 40, 100, 300, 450, 600),
  { name: "Surprise", kind: "surprise" },
  p("Jerusalem", 120, "ps", 8, 40, 100, 300, 450, 600),
  { name: "In Prison", kind: "prison" },
  // right column (11-19)
  p("Chongjin", 130, "kp", 10, 50, 150, 450, 625, 750),
  { name: "FESCO", kind: "power", price: 150 },
  p("Hamhung", 140, "kp", 10, 50, 150, 450, 625, 750),
  p("Pyongyang", 160, "kp", 12, 60, 180, 500, 700, 900),
  airport("AII Airport"),
  p("Vienna", 180, "de", 14, 70, 200, 550, 750, 950),
  { name: "Treasure", kind: "treasure" },
  p("Paris", 190, "de", 16, 80, 220, 600, 800, 1000),
  p("Berlin", 200, "de", 16, 80, 220, 600, 800, 1000),
  // bottom-right corner (20)
  { name: "Vacation", kind: "vacation" },
  // bottom row, right -> left (21-29)
  p("Vanuatu", 260, "vu", 22, 110, 330, 800, 975, 1150),
  { name: "Surprise", kind: "surprise" },
  p("Papua New Guinea", 280, "pg", 24, 120, 360, 850, 1025, 1200),
  p("Federated States of Micronesia", 270, "fm", 24, 120, 360, 850, 1025, 1200),
  airport("ISI Airport"),
  p("Narva", 210, "ee", 18, 90, 250, 700, 875, 1050),
  { name: "WAPDA", kind: "water", price: 150 },
  p("Tartu", 220, "ee", 18, 90, 250, 700, 875, 1050),
  p("Tallinn", 240, "ee", 20, 100, 300, 750, 925, 1100),
  // bottom-left corner (30)
  { name: "Go to prison", kind: "goPrison" },
  // left column, bottom -> top (31-39)
  p("Sharjah", 290, "ae", 26, 130, 390, 900, 1100, 1275),
  p("Abu Dhabi", 300, "ae", 26, 130, 390, 900, 1100, 1275),
  { name: "Treasure", kind: "treasure" },
  p("Dubai", 320, "ae", 28, 150, 450, 1000, 1200, 1400),
  airport("JI Airport"),
  { name: "Surprise", kind: "surprise" },
  p("Faisalabad", 360, "pk", 35, 175, 500, 1100, 1300, 1500),
  { name: "Patwari Tax", kind: "premium", price: 75 },
  p("Islamabad", 400, "pk", 50, 200, 600, 1400, 1700, 2000),
];


export const PLAYER_COLORS = [
  // Row 1: lime, yellow, orange, red
  "#C2E05E",
  "#FCC83B",
  "#F58238",
  "#B5423E",
  // Row 2: blue, cyan, teal, green
  "#689EDB",
  "#7CEAF2",
  "#008278",
  "#6CE05A",
  // Row 3: brown, magenta, pink, purple
  "#966F5B",
  "#BD3497",
  "#FB779A",
  "#7D5FE0",
] as const;

const ERROR_TOAST_CLASSES = {
  toast: "!bg-toast !border-0 !shadow-lg !rounded-xl",
  title: "!text-zinc-100 !font-semibold !text-sm",
  description: "!text-zinc-400 !text-xs",
  icon: "!text-red-400",
};

const ERROR_MESSAGES: Record<string, { title: string; description: string }> = {
  MISSING_USERNAME: {
    title: "Username required",
    description: "Enter a username to continue.",
  },
  MISSING_ROOMID: {
    title: "Room ID required",
    description: "Enter a room ID to continue.",
  },
  SHORT_USERNAME: {
    title: "Username too short",
    description: "Username must be between 2 and 16 characters."
  },
  WRONG_ROOMID: {
    title: "Room ID error",
    description: "Room ID must be 6 alphanumerical letters."
  },
  ROOM_JOIN_ERROR: {
    title: "Error joining room",
    description: "Could not join room."
  },
  ROOM_CREATE_ERROR: {
    title: "Error creating room",
    description: "Could not create room."
  },
  ROOM_NOT_FOUND: {
    title: "Error finding room",
    description: "Could not find room."
  },
  COLOR_TAKEN: {
    title: "Color unavailable",
    description: "Pick another color!",
  },
  TRADE_ERROR: {
    title: "Trade unavailable",
    description: "This trade could not be completed.",
  },
};

export function showErrorToast(code: string, err?: unknown) {
  const { title, description } = ERROR_MESSAGES[code] ?? {
    title: "Something went wrong",
    description: "Please try again.",
  };

  toast.error(title, {
    description: err instanceof Error ? `${description} ${err.message}` : description,
    classNames: ERROR_TOAST_CLASSES
  });
}

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Soft fade-up used when a panel first appears. `delay` staggers panels. */
export const enter = (delay = 0) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: EASE, delay },
});


export type PlayerColor = (typeof PLAYER_COLORS)[number];

/** Time one tile-to-tile step takes (ms). Used by the movement loop and the animation. */
export const TOKEN_STEP_MS = 130;
export const MOVE_DECEL = 1.6;

export const PRISON_TILE = 10;
export const GO_TO_PRISON_TILE = 30;
export const BAIL_COST = 50;

export function getRollLandingDelay(
  prevState: GameState | null,
  nextState: GameState,
  rollDurationMs: number
): number {
  if (!nextState.dice) return 0;
  const [d1, d2] = nextState.dice;
  const steps = d1 + d2;
  const rollerId = nextState.currentTurnPlayerId;
  const roller = rollerId ? nextState.players[rollerId] : undefined;
  const prevRoller = rollerId ? prevState?.players[rollerId] : undefined;

  if (!rollerId || !roller || (prevRoller?.inJail && roller.inJail)) {
    return rollDurationMs;
  }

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
  if (skipsWalk) return rollDurationMs;

  const cardMoved =
    dest !== landedTile && (Boolean(nextState.lastCard) || landedGoToPrison);
  return (
    rollDurationMs +
    steps * TOKEN_STEP_MS +
    (cardMoved ? 300 : 0)
  );
}

export type PardonDeck = "treasure" | "surprise";

export type CardDraw = {
  id: string;
  deck: PardonDeck;
  title: string;
  description: string;
  playerId: string;
  playerName: string;
};

export type AuctionState = {
  id: string;
  tileIndex: number;
  starterId: string;
  currentBid: number;
  highestBidderId: string | null;
  endsAt: number;
  durationMs: number;
};

export const PARDON_CARD_STYLE = {
  hex: "#F472B6",
  bg: "color-mix(in srgb, #F472B6 24%, var(--background))",
  border: "color-mix(in srgb, #F472B6 55%, transparent)",
};

export type RoomSettings = {
  maxPlayers: number;
  privateRoom: boolean;
  allowBots: boolean;
  x2Rent: boolean;
  vacationCash: boolean;
  auction: boolean;
  noRentInPrison: boolean;
  mortgage: boolean;
  evenBuild: boolean;
  startingCash: number;
};

export type PlayerGameState = {
  color: string;
  position: number;
  cash: number;
  inJail: boolean;
  jailTurns: number;
  onVacation?: boolean;
  isBankrupt: boolean;
  pardonCards?: PardonDeck[];
};

export type PropertyState = {
  ownerId: string;
  houses: number; // 0–4 houses, 5 = hotel
  isMortgaged: boolean;
};

export type TradeOffer = {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerProperties: number[];
  requestProperties: number[];
  offerPardons?: number;
  requestPardons?: number;
  createdAt: number;
};

export type GameState = {
  status: "WAITING" | "PLAYING" | "FINISHED";
  settings: RoomSettings;
  players: Record<string, PlayerGameState>;
  turnOrder: string[];
  currentTurnPlayerId: string | null;
  turnPhase: "ROLL" | "ACTION" | "END_TURN";
  dice: [number, number] | null;
  rollCount: number;
  doublesCount: number;
  vacationPool: number;
  properties: Record<number, PropertyState>; // keyed by tile index (0–39)
  lastCard?: CardDraw | null;
  auction?: AuctionState | null;
  trades?: TradeOffer[];
  winnerId?: string | null;
  history: HistoryEntry[];
};

export type Player = {
  id: string;
  name: string;
  isHost: boolean;
  isConnected: boolean;
  disconnectExpiresAt: number | null;
  color: string;
  position: number;
  inJail?: boolean;
  jailTurns?: number;
  isBankrupt?: boolean;
};

export type ChatMessage = {
  id: number;
  author: string;
  text: string;
};

export type HistoryEntry = {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
};