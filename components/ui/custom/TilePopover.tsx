"use client";

import type { ReactElement } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Dices, DollarSign, Faucet, HandCoins, Hotel, House, Zap } from "lucide-react";
import naziFlag from "@/components/images/nazi-flag.png";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";

import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  GameState,
  Player,
  Tile,
  getDowngradeRefund,
  getHousePrice,
  getMortgageValue,
  getSellValue,
  getSetTileIndices,
  getUnmortgageCost,
  TILES,
} from "@/lib/types";
import { socket } from "@/lib/socket";
import { AirportIcon } from "./Icons";
import PlayerToken from "./PlayerToken";

type Side = "top" | "right" | "bottom" | "left";

export interface TilePopoverProps {
  tileIndex: number;
  tile: Tile;
  /** Which edge of the board the tile sits on. */
  side: Side;
  gameState: GameState | null;
  currentPlayerId: string;
  players: Player[];
  isAnimating: boolean;
  /** The tile element that opens the popover when clicked. */
  children: ReactElement;
}

// Open the card toward the middle of the board.
const POPOVER_SIDE: Record<Side, Side> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};

const PopoverArrow = () => (
  <PopoverPrimitive.Arrow
    className={[
      "flex text-[#2d2850]",
      "data-[side=bottom]:-top-2",
      "data-[side=top]:-bottom-2 data-[side=top]:rotate-180 data-[side=top]:text-[#1f1b3a]",
      "data-[side=left]:-right-3.25 data-[side=left]:rotate-90 data-[side=left]:text-[#292447]",
      "data-[side=right]:-left-3.25 data-[side=right]:-rotate-90 data-[side=right]:text-[#292447]",
    ].join(" ")}
  >
    <svg width="20" height="10" viewBox="0 0 20 10" fill="currentColor" aria-hidden>
      <path d="M0 10 L8.6 1.4 Q10 0 11.4 1.4 L20 10 Z" />
    </svg>
  </PopoverPrimitive.Arrow>
);

export default function TilePopover({
  tileIndex,
  tile,
  side,
  gameState,
  currentPlayerId,
  players,
  isAnimating,
  children,
}: TilePopoverProps) {
  // Only buyable tiles have a rent table / ownership controls.
  if (!["property", "airport", "water", "power"].includes(tile.kind)) return <>{children}</>;

  const isAirport = tile.kind === "airport";
  const isCompany = tile.kind === "water" || tile.kind === "power";
  const isProperty = tile.kind === "property";

  const setIndices = getSetTileIndices(tileIndex);

  const ownership = gameState?.properties?.[tileIndex];
  const owner = ownership ? players.find((p) => p.id === ownership.ownerId) : undefined;
  const isMine = ownership?.ownerId === currentPlayerId;
  const isMyTurn = gameState?.status === "PLAYING" && gameState?.currentTurnPlayerId === currentPlayerId;
  const canManage = isMine && isMyTurn && !isAnimating && !gameState?.auction;

  const myCash = gameState?.players?.[currentPlayerId]?.cash ?? 0;

  const ownedInSet = ownership
    ? setIndices.filter((i) => gameState?.properties?.[i]?.ownerId === ownership.ownerId).length
    : 0;
  const ownerHasFullSet = Boolean(ownership && setIndices.length > 0 && ownedInSet === setIndices.length);
  const setHasMortgage = setIndices.some((i) => gameState?.properties?.[i]?.isMortgaged);
  const setHasHouses = setIndices.some((i) => (gameState?.properties?.[i]?.houses ?? 0) > 0);

  const setHouseCounts = setIndices.map((i) => gameState?.properties?.[i]?.houses ?? 0);
  const minSetHouses = setHouseCounts.length ? Math.min(...setHouseCounts) : 0;
  const maxSetHouses = setHouseCounts.length ? Math.max(...setHouseCounts) : 0;

  const evenBuild = gameState?.settings.evenBuild ?? true;
  const mortgageEnabled = gameState?.settings.mortgage ?? false;

  const housePrice = getHousePrice(tile);
  const downgradeRefund = getDowngradeRefund(tile);
  const mortgageVal = getMortgageValue(tile);
  const unmortgageCost = getUnmortgageCost(tile);
  const sellVal = getSellValue(tile);

  const canUpgrade =
    canManage &&
    isProperty &&
    Boolean(ownership) &&
    ownership!.houses < 5 &&
    ownerHasFullSet &&
    !setHasMortgage &&
    (!evenBuild || ownership!.houses <= minSetHouses) &&
    myCash >= housePrice;

  const canDowngrade =
    canManage &&
    isProperty &&
    Boolean(ownership) &&
    ownership!.houses > 0 &&
    (!evenBuild || ownership!.houses >= maxSetHouses);

  const canMortgage =
    canManage &&
    mortgageEnabled &&
    Boolean(ownership) &&
    !ownership!.isMortgaged &&
    !setHasHouses;

  const canUnmortgage =
    canManage &&
    mortgageEnabled &&
    Boolean(ownership) &&
    ownership!.isMortgaged &&
    myCash >= unmortgageCost;

  const canSell =
    canManage &&
    Boolean(ownership) &&
    !ownership!.isMortgaged &&
    !setHasHouses;

  const ownedAirports =
    ownership && isAirport
      ? Object.entries(gameState?.properties ?? {}).filter(
          ([idx, p]) =>
            p.ownerId === ownership.ownerId && !p.isMortgaged && TILES[Number(idx)]?.kind === "airport"
        ).length
      : 0;

  const RENT_LABELS = isAirport
    ? [
        { label: "one airport is owned", value: tile.oneAirport, active: ownedAirports === 1 && !ownership?.isMortgaged },
        { label: "2 airports are owned", value: tile.twoAirport, active: ownedAirports === 2 && !ownership?.isMortgaged },
        { label: "3 airports are owned", value: tile.threeAirport, active: ownedAirports === 3 && !ownership?.isMortgaged },
        { label: "4 airports are owned", value: tile.fourAirport, active: ownedAirports >= 4 && !ownership?.isMortgaged },
      ]
    : [
        {
          label: "with rent",
          value:
            ownership?.houses === 0 && ownerHasFullSet && gameState?.settings.x2Rent
              ? (tile.rent ?? 0) * 2
              : tile.rent,
          active: ownership?.houses === 0 && !ownership?.isMortgaged,
          doubled: Boolean(ownership?.houses === 0 && ownerHasFullSet && gameState?.settings.x2Rent),
        },
        { label: "with one house", value: tile.oneHouse, active: ownership?.houses === 1 && !ownership?.isMortgaged },
        { label: "with two houses", value: tile.twoHouse, active: ownership?.houses === 2 && !ownership?.isMortgaged },
        { label: "with three houses", value: tile.threeHouse, active: ownership?.houses === 3 && !ownership?.isMortgaged },
        { label: "with four houses", value: tile.fourHouse, active: ownership?.houses === 4 && !ownership?.isMortgaged },
        { label: "with a hotel", value: tile.hotel, active: ownership?.houses === 5 && !ownership?.isMortgaged },
      ];

  return (
    <Popover>
      <PopoverTrigger render={children} nativeButton={false} />

      <PopoverContent
        side={POPOVER_SIDE[side]}
        sideOffset={20}
        // overflow-visible so the arrow isn't clipped; the clipping happens on the inner wrapper
        className="w-64 gap-0 overflow-visible border-0 bg-transparent p-0 text-white shadow-none ring-0 font-fira"
      >
        <PopoverArrow />

        <div className="relative overflow-hidden rounded-lg bg-linear-to-b from-chart-5 to-toast shadow-2xl">
          {/* Subtle blurred flag background */}
          {tile.flag && (
            <Image
              src={tile.flag === "de" ? naziFlag : `https://flagcdn.com/w320/${tile.flag}.png`}
              alt=""
              aria-hidden
              fill
              unoptimized
              className={`pointer-events-none scale-125 object-cover opacity-20 blur-sm ${tile.flag === "de" && "ml-8"}`}
            />
          )}

          <div className="relative px-5 pb-4 pt-4">
            <PopoverHeader className="mb-3">
              <PopoverTitle className="flex flex-col items-center gap-1.5 text-center text-xl tracking-tight">
                {tile.kind === "airport" && <AirportIcon className="size-7" />}
                {tile.kind === "power" && <Zap className="size-7 fill-yellow-400 stroke-1 text-yellow-400 drop-shadow" />}
                {tile.kind === "water" && <Faucet className="size-7 fill-sky-300 stroke-0 drop-shadow" />}
                <span>{tile.name}</span>

                {ownership && owner && (
                  <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-medium text-white/75">
                    <PlayerToken color={owner.color} className="size-3.5 shrink-0" />
                    <span>{isMine ? "Owned by you" : `Owned by ${owner.name}`}</span>
                    {ownership.isMortgaged && (
                      <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        Mortgaged
                      </span>
                    )}
                  </span>
                )}
              </PopoverTitle>
            </PopoverHeader>

            {!isCompany && (
              <div className="mb-2 flex justify-between font-sans text-xs text-white/60">
                <span className="border-b border-white/30 pb-0.5">when</span>
                <span className="border-b border-white/30 pb-0.5">get</span>
              </div>
            )}

            <ul className="flex flex-col gap-1.5 py-1">
              {!isCompany ? (
                <>
                  {RENT_LABELS.map((row) => (
                    <li
                      key={row.label}
                      className={`flex items-center justify-between rounded px-1.5 py-0.5 font-sans text-xs ${
                        row.active ? "bg-white/15 font-semibold text-white" : "text-white/85"
                      }`}
                    >
                      <span>
                        {row.label}
                        {"doubled" in row && row.doubled ? " (×2)" : ""}
                      </span>
                      <span className="flex gap-px text-xs tracking-wide">
                        <span>$</span>
                        <span>{row.value}</span>
                      </span>
                    </li>
                  ))}
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center">
                  <p className="flex flex-col items-center">
                    <span>If one company is owned,</span>
                    <span className="inline-flex items-center gap-1">
                      get $4 × <Dices size={18} />
                    </span>
                  </p>

                  <p className="flex flex-col items-center">
                    <span>If two companies are owned,</span>
                    <span className="inline-flex items-center gap-1">
                      get $10 × <Dices size={18} />
                    </span>
                  </p>
                </div>
              )}
            </ul>

            <div
              className={`mt-1 flex border-t border-white/10 pt-3 text-center font-sans ${
                isAirport || isCompany ? "justify-center" : "justify-between"
              }`}
            >
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-[11px] text-white/80">Price</span>
                <span className="text-xs">{tile.price}$</span>
              </div>
              {!isAirport && !isCompany && (
                <>
                  <div className="flex flex-col items-center gap-1">
                    <House className="size-3.5" />
                    <span className="text-xs">{housePrice}$</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <Hotel className="size-3.5" />
                    <span className="text-xs">{housePrice}$</span>
                  </div>
                </>
              )}
            </div>

            {isMine && ownership && (
              <div
                className={`mt-3 flex items-center border-t border-white/15 pt-3 font-sans ${
                  isProperty ? "justify-between" : "justify-center"
                }`}
              >
                {isProperty && (
                  <div className="flex items-center gap-1.5">
                    <Tooltip>
                      <TooltipTrigger render={<span className="inline-flex" />}>
                        <button
                          type="button"
                          disabled={!canUpgrade}
                          onClick={() => socket.emit("property:upgrade", tileIndex)}
                          className="flex size-8 items-center justify-center rounded-md bg-primary text-white transition hover:bg-primary-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowUp size={16} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          {ownership.houses >= 5
                            ? "Max level (Hotel)"
                            : !ownerHasFullSet
                            ? "Own full set to upgrade"
                            : setHasMortgage
                            ? "Unmortgage set to upgrade"
                            : ownership.houses === 4
                            ? `Build Hotel (-$${housePrice})`
                            : `Upgrade (-$${housePrice})`}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger render={<span className="inline-flex" />}>
                        <button
                          type="button"
                          disabled={!canDowngrade}
                          onClick={() => socket.emit("property:downgrade", tileIndex)}
                          className="flex size-8 items-center justify-center rounded-md bg-white/10 text-white transition hover:bg-white/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ArrowDown size={16} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          {ownership.houses <= 0
                            ? "No houses to downgrade"
                            : `Downgrade (+$${downgradeRefund})`}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <Tooltip>
                    <TooltipTrigger render={<span className="inline-flex" />}>
                      <button
                        type="button"
                        disabled={ownership.isMortgaged ? !canUnmortgage : !canMortgage}
                        onClick={() =>
                          socket.emit(
                            ownership.isMortgaged ? "property:unmortgage" : "property:mortgage",
                            tileIndex
                          )
                        }
                        className={`flex size-8 items-center justify-center rounded-md text-white transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
                          ownership.isMortgaged
                            ? "bg-amber-600/85 hover:bg-amber-500"
                            : "bg-white/10 hover:bg-white/20"
                        }`}
                      >
                        <HandCoins size={16} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>
                        {!mortgageEnabled
                          ? "Mortgage is disabled"
                          : ownership.isMortgaged
                          ? `Unmortgage (-$${unmortgageCost})`
                          : setHasHouses
                          ? "Sell houses in set to mortgage"
                          : `Mortgage (+$${mortgageVal})`}
                      </p>
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger render={<span className="inline-flex" />}>
                      <button
                        type="button"
                        disabled={!canSell}
                        onClick={() => socket.emit("property:sell", tileIndex)}
                        className="flex size-8 items-center justify-center rounded-md bg-destructive/80 text-white transition hover:bg-destructive active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <DollarSign size={16} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>
                        {ownership.isMortgaged
                          ? "Unmortgage to sell"
                          : setHasHouses
                          ? "Sell houses in set to sell"
                          : `Sell (+$${sellVal})`}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
