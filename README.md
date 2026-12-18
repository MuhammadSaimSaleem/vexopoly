# Vexopoly

A real-time multiplayer, Richup-style Monopoly web game built with **Next.js 16**, **Express**, **Socket.IO**, and **Prisma 7 (PostgreSQL / Neon)**.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend (`client/`)** | Next.js `16.4.6` (App Router, Turbopack, standalone output), React `19.3.0`, TypeScript, Tailwind CSS v4, Base UI, Framer Motion, Lucide React, Sonner, `socket.io-client` |
| **Backend (`server/`)** | Node.js, Express `5.3.0`, Socket.IO `4.8.4`, Prisma `7.10.1` (`@prisma/adapter-pg`), Neon (`@neon/config`, `@neon/env`), `tsx` |
| **Database** | PostgreSQL / Neon (`neondb`) |
| **Hosting / Containers** | Docker / Docker Compose, Vercel (frontend), Railway (backend), Neon (managed Postgres) |

---

## Repository Structure

```text
monopoly/
├── .gitignore
├── docker-compose.yml              # Local/self-hosted Postgres + server + client stack
├── client/
│   ├── Dockerfile
│   ├── next.config.ts              # Standalone output + /api/:path* rewrite to NEXT_PUBLIC_SERVER_URL
│   ├── package.json
│   ├── app/
│   │   ├── layout.tsx              # Root layout, fonts, Toaster, TooltipProvider, PlayerProvider
│   │   ├── page.tsx                # Renders landing page
│   │   ├── landing/page.tsx        # Create/join room UI
│   │   └── game-room/[id]/page.tsx # Dynamic room page rendering MonopolyBoard
│   ├── components/
│   │   ├── contexts/PlayerContext.tsx
│   │   ├── images/                 # dice.png, nazi-flag.png
│   │   └── ui/custom/
│   │       ├── MonopolyBoard.tsx   # Main room layout, sockets, sidebars, settings, tabs, card banner
│   │       ├── CenterBoard.tsx     # 40-tile board, dice, center action buttons, roll/sound/float timing
│   │       ├── TilePopover.tsx     # Tile rent table + upgrade/downgrade/mortgage/sell controls
│   │       ├── BoardToken.tsx      # Animated player token on board tiles / prison cell
│   │       ├── PlayerLayer.tsx     # Token positioning & path walking layer
│   │       ├── PlayerToken.tsx     # Token badge component
│   │       ├── Dice.tsx            # 3D animated dice
│   │       ├── ColorPicker.tsx     # Player token color selector
│   │       ├── TradeModal.tsx      # Create/counter trade offer modal
│   │       ├── IncomingTradeModal.tsx
│   │       ├── AuctionModal.tsx    # Timed +$2 / +$10 / +$100 auction modal
│   │       ├── BankruptModal.tsx   # Declare bankruptcy confirmation
│   │       ├── WinnerModal.tsx     # Animated win modal + host New Game action
│   │       └── Icons.tsx           # Custom board icons
│   ├── lib/
│   │   ├── socket.ts               # Socket.IO client configured via NEXT_PUBLIC_SERVER_URL
│   │   ├── sound.ts                # Web Audio API sound loader & player
│   │   └── types.ts                # Shared board tiles, property sets, animations & state types
│   └── public/sounds/              # Sound effects (bail, buy, cash, dice, join, patwari, prison, start, STcard, turn, etc.)
└── server/
    ├── Dockerfile
    ├── neon.ts                     # Neon branch/service config
    ├── package.json
    ├── prisma7.config.ts           # Prisma 7 config (prefers DATABASE_URL_UNPOOLED)
    ├── tsconfig.json
    ├── prisma/
    │   ├── schema.prisma           # Room, Player, Message models
    │   └── migrations/             # 9 SQL migrations
    └── src/
        ├── index.ts                # Express + Socket.IO server, CORS, /health, graceful shutdown
        ├── game/generateRoomID.ts  # 6-char room code generator
        ├── routes/rooms.ts         # POST /api/rooms & POST /api/rooms/:roomId
        ├── sockets/
        │   ├── gameHandler.ts      # Authoritative game state machine, turns, trades, auctions, disconnect grace
        │   └── chatHandler.ts      # Real-time room chat persisted to Postgres
        └── lib/
            ├── prisma.ts           # PrismaClient via PrismaPg adapter
            ├── types.ts            # Server game state, board tiles & property sets
            ├── tileLogic.ts        # Rent calculation, set rules, prison & tile landing logic
            └── cards.ts            # Treasure (17 cards) & Surprise (16 cards) decks & effects
```

---

## Database Schema (`server/prisma/schema.prisma`)

- **`Room`**: `id` (6-char code), `status` (`WAITING` | `PLAYING` | `FINISHED`), `hostId`, `gameState` (`Json?`), `createdAt`, relations to `players` and `messages`.
- **`Player`**: `id` (cuid), `token` (uuid), `username`, `roomId`, `isConnected`, `createdAt`, relation to `messages`.
- **`Message`**: `id`, `text`, `author`, `createdAt`, `roomId`, optional `playerId`.

---

## Board & Property Sets

The board has 40 tiles (`0`–`39`) in `TILES` ([client/lib/types.ts](client/lib/types.ts), [server/src/lib/types.ts](server/src/lib/types.ts)):

- **8 Country Sets (`PROPERTY_SETS`)**:
  - **Rwanda (`rw`)** `#D4AF37`, house `$50`: Rubavu (`$60`), Kigali (`$80`)
  - **Palestine (`ps`)** `#86EFAC`, house `$50`: Tel Aviv (`$100`), Gaza (`$110`), Jerusalem (`$120`)
  - **North Korea (`kp`)** `#1E3A8A`, house `$100`: Chongjin (`$130`), Hamhung (`$140`), Pyongyang (`$160`)
  - **Nazi (`de`)** `#DC2626`, house `$100`: Vienna (`$180`), Paris (`$190`), Berlin (`$200`)
  - **Oceania (`oceania`)** `#38BDF8`, house `$150`: Vanuatu (`$260`), Papua New Guinea (`$280`), Federated States of Micronesia (`$270`)
  - **Estonia (`ee`)** `#2563EB`, house `$150`: Narva (`$210`), Tartu (`$220`), Tallinn (`$240`)
  - **UAE (`ae`)** `#09090B`, house `$200`: Sharjah (`$290`), Abu Dhabi (`$300`), Dubai (`$320`)
  - **Pakistan (`pk`)** `#16A34A`, house `$200`: Faisalabad (`$360`), Islamabad (`$400`)
- **4 Airports (`$200`)**: FI Airport (`5`), AII Airport (`15`), ISI Airport (`25`), JI Airport (`35`) — rent tiers `$25 / $50 / $100 / $200` across unmortgaged airports.
- **2 Companies (`$150`)**: FESCO (`12`, power), WAPDA (`27`, water) — rent `4×` or `10×` dice sum across unmortgaged companies.
- **Special Tiles**: Start (`0`), Earnings Tax (`4`, 10% cash), In Prison (`10`), Vacation (`20`), Go to prison (`30`), Patwari Tax (`38`, `$75`), Treasure (`2, 17, 33`), Surprise (`8, 22, 36`).

---

## Gameplay Mechanics

### Lobby & Room Settings (`RoomSettings`)
Editable by the host in `WAITING` status (`room:update-settings`):
- **`maxPlayers`** (`2`–`8`, default `4`) — enforced on `POST /api/rooms/:roomId`
- **`privateRoom`** (boolean, default `true`)
- **`allowBots`** (UI placeholder marked Coming Soon)
- **`x2Rent`** — doubles base rent on unimproved properties when owning a full set
- **`vacationCash`** — collects Earnings Tax, Patwari Tax, Bail, and bank card fines into `vacationPool`, paid out on landing on Vacation
- **`auction`** — replaces skipping an unowned tile with a live timed auction
- **`noRentInPrison`** — skips rent collection while the owner is in Prison
- **`mortgage`** — allows mortgaging (50% value) and unmortgaging (55% cost) unbuilt sets
- **`evenBuild`** (default `true`) — enforces even building/selling of houses within a set
- **`startingCash`** (`$500`–`$3000`, default `$1500`)

### Core Game Rules
- **Movement & Start:** Rolling `2d6` moves tokens step-by-step. Passing Start awards `+$200`; landing directly on Start awards `+$300`.
- **Doubles & Vacation:** Rolling doubles grants an extra roll (up to 2 times; **3 consecutive doubles** sends the player straight to Prison). Landing on Vacation sets `onVacation = true`, skipping the player's next turn (if all other players are on Vacation, the active player immediately takes consecutive turns).
- **Prison:** Players enter Prison via `Go to prison`, 3 consecutive doubles, or a `Go to prison` card. To escape, a jailed player can pay `$50` bail (`game:pay-bail`), use a held Pardon card (`game:use-pardon`), or roll doubles (`game:roll`). After 2 failed rolls, they are automatically released to the Visiting area on their 3rd turn and roll normally from tile `10`.
- **Property Management (`TilePopover`):** Only the owner on their turn (outside active auctions) can upgrade (`property:upgrade`, up to 4 houses + 1 hotel), downgrade (`property:downgrade`, 50% house price refund), mortgage/unmortgage (`property:mortgage` / `property:unmortgage`), or sell back to the bank (`property:sell`, 50% tile price when unmortgaged and unbuilt).
- **Auctions (`AuctionModal`):** When `auction` is enabled and a player clicks **Auction** (`game:auction`), a 10-second bidding modal opens starting at `$0`. Non-bankrupt players with sufficient cash bid `+$2`, `+$10`, or `+$100` (`game:auction-bid`). Late bids with under 5 seconds left extend the timer to `5s`. When the timer expires, the highest bidder pays and receives the property.
- **Trading (`TradeModal` / `IncomingTradeModal`):** Players can trade cash, unbuilt properties, and Pardon cards (`trade:create`, `trade:accept`, `trade:decline`, `trade:counter`), with live drafting indicators (`trade:draft`) and automatic incoming trade popups.
- **Cards (`server/src/lib/cards.ts`):**
  - **Treasure (17 cards):** Happy holidays (`+$20`), Trading stocks (`+$50`), Sibling gift (`+$100`), Advance to Start (`+$200`), Go to prison, Gift cards (`+$100`), Found a wallet (`+$200`), Lottery (`+$15`), Renovate properties (`-$30/house`, `-$120/hotel`), Beneficial business decisions (`+$25`), Tax refund (`+$100`), Phone died (`-$50`), Pardon card (light pink with bird icon, kept/traded until used), Host a party (`+$50` from each active player), Car ran out of gas (`-$50`), Happy birthday (`+$10` from each active player), Car rental insurance (`-$60`).
  - **Surprise (16 cards):** Advance to the next airport, Go back 3 steps (resolves landing tile), Advance to Start (`+$200`), Tax (`-$20`), Advance to the next company, Stock dividend (`+$60`), Pardon card, Go to prison, Advance to Vanuatu (`+$200` if passing Start), New investment (`-$50` to each active player), Advance to Pyongyang (`+$200` if passing Start), Redesign properties (`-$25/house`, `-$100/hotel`), Scholarship (`+$100`), Take a trip to FIAirport (`+$200` if passing Start), Step-sister needs assistance (`-$50`), Advance to Islamabad.
- **Debt, Bankruptcy & Win:** Players can go into negative cash (`red` indicator) and cannot roll or end their turn until settling debt (mortgaging, downgrading, selling, trading) or declaring bankruptcy (`game:bankrupt`). Bankruptcy releases all properties back to unowned, returns Pardon cards to their decks, and marks the player inactive while letting them spectate. When 1 active player remains, `WinnerModal` opens with a host-only **New Game** (`game:new`) reset button.
- **Disconnect Handling:** Disconnecting starts a 10-second grace timer (`DISCONNECT_GRACE_MS`); if the player does not reconnect, they are removed from the room and active play.

---

## API & Socket Events

### HTTP Endpoints (`server/`)
- `POST /api/rooms` — Creates a room (`{ username }`) → `{ roomId, playerId, token }`
- `POST /api/rooms/:roomId` — Joins a `WAITING` room (`{ username }`, enforces `settings.maxPlayers`) → `{ playerId, username, token }`
- `GET /health` — Returns `200 { ok: true }`

### Socket.IO Events (`server/src/sockets/`)
- **Client → Server:** `room:join`, `room:kick`, `room:update-settings`, `player:color`, `game:start`, `game:new`, `game:roll`, `game:pay-bail`, `game:use-pardon`, `game:end-turn`, `game:buy`, `game:auction`, `game:auction-bid`, `game:skip`, `game:bankrupt`, `property:upgrade`, `property:downgrade`, `property:mortgage`, `property:unmortgage`, `property:sell`, `trade:draft`, `trade:create`, `trade:accept`, `trade:decline`, `trade:counter`, `chat:message`
- **Server → Client:** `room:state`, `room:players`, `room:kicked`, `trade:drafts`, `chat:history`, `chat:message`, `error:auth`, `error:color`, `error:trade`, `error:server`

---

## Local Development

### 1. Server (`server/`)
Create `server/.env` (see [server/.env.example](file:///C:/Work/monopoly/server/.env.example)):

```env
PORT=8080
DATABASE_URL="postgresql://..."
CLIENT_ORIGIN=http://localhost:3000
```

Run migrations and start the backend:

```bash
cd server
npm install
npm run prisma:migrate
npm run dev
```

### 2. Client (`client/`)
No `.env` file is required in development (`NEXT_PUBLIC_SERVER_URL` defaults to `http://localhost:8080` when `NODE_ENV=development`).

```bash
cd client
npm install
npm run dev
```

### 3. Docker Compose
```bash
docker compose up --build
```

---

## Production Hosting Setup

- **Database (Neon):** Linked to Neon project via [neon.ts](file:///C:/Work/monopoly/server/neon.ts) and [prisma7.config.ts](file:///C:/Work/monopoly/server/prisma7.config.ts) (`DATABASE_URL` for pooled runtime, `DATABASE_URL_UNPOOLED` for `prisma migrate deploy`).
- **Backend (Railway):** Deployed from `server/` on port `8080` with `DATABASE_URL` and `CLIENT_ORIGIN=https://<your-vercel-domain>`.
- **Frontend (Vercel):** Deployed from `client/` with `NEXT_PUBLIC_SERVER_URL=https://<your-railway-domain>` configured for both Production and Preview builds (used at build time by [next.config.ts](file:///C:/Work/monopoly/client/next.config.ts) `/api/*` rewrites and [socket.ts](file:///C:/Work/monopoly/client/lib/socket.ts)).
