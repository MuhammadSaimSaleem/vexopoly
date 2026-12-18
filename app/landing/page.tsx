"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";

import { ChevronsRight, UsersRound } from "lucide-react";
import DiceImg from "@/components/images/dice.png";
import { usePlayer } from "@/components/contexts/PlayerContext";
import { showErrorToast } from "@/lib/types";

function MonopolyLandingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = usePlayer();

  const roomIdQuery = searchParams.get("roomId")?.toUpperCase() ?? "";
  const [username, setUsername] = useState("");
  const [roomId, setRoomId] = useState(roomIdQuery);
  const [isLoading, setIsLoading] = useState(false);

  const validateUsername = (name: string): string | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      showErrorToast("MISSING_USERNAME");
      return null;
    }
    if (trimmed.length < 2 || trimmed.length > 16) {
      showErrorToast("SHORT_USERNAME");
      return null;
    }
    return trimmed;
  };

  const validateRoomId = (id: string): string | null => {
    const trimmed = id.trim().toUpperCase();
    if (!trimmed) {
      showErrorToast("MISSING_ROOMID");
      return null;
    }
    if (!/^[A-Z0-9]{6}$/.test(trimmed)) {
      showErrorToast("WRONG_ROOMID");
      return null;
    }
    return trimmed;
  };

  const handlePlay = async () => {
    if (isLoading) return;

    const cleanName = validateUsername(username);
    if (!cleanName) return;

    const cleanRoomId = validateRoomId(roomId || roomIdQuery);
    if (!cleanRoomId) return;

    setIsLoading(true);
    try {
      const res = await fetch(`/api/rooms/${cleanRoomId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: cleanName, roomId: cleanRoomId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      setSession({
        playerId: data.playerId,
        username: cleanName,
        token: data.token,
      });

      router.push(`/game-room/${cleanRoomId}`);
    } catch (err) {
      showErrorToast("ROOM_JOIN_ERROR", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    if (isLoading) return;

    const cleanName = validateUsername(username);
    if (!cleanName) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: cleanName }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setSession({
        playerId: data.playerId,
        username: cleanName,
        token: data.token,
      });

      router.push(`/game-room/${data.roomId}`);
    } catch (err) {
      showErrorToast("ROOM_CREATE_ERROR", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="dark relative min-h-screen w-full bg-background bg-linear-to-b from-background via-surface-subtle to-primary-subtle flex flex-col items-center justify-between overflow-hidden font-sans select-none text-foreground">
      <div className="z-10 flex flex-col items-center mt-16 md:mt-24 w-full max-w-md px-4">
        <div className="mb-4 drop-shadow-[0_10px_25px_var(--primary-subtle)]">
          <Image
            src={DiceImg}
            alt="Dice"
            width={200}
            style={{ height: "auto" }}
            priority
            className="object-contain"
          />
        </div>

        <h1 className="text-5xl md:text-6xl font-black tracking-wider uppercase text-center">
          <span className="text-foreground">VEXO</span>
          <span className="text-chart-2">POLY</span>
        </h1>

        <p className="mt-2 text-lg md:text-xl text-primary-subtle-foreground font-medium tracking-wide">
          Rule the economy
        </p>
        <p className="mt-1 text-sm text-muted-foreground font-semibold tracking-widest uppercase">
          By Vex
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handlePlay();
          }}
          className="mt-12 w-full max-w-65 flex flex-col items-center gap-4"
        >
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your name"
            disabled={isLoading}
            className="w-full bg-card text-foreground placeholder:text-muted-foreground text-sm px-4 py-3 rounded-lg border border-border-strong focus:outline-none focus:border-chart-2 focus:ring-2 focus:ring-ring/40 transition disabled:opacity-50"
          />

          {!roomIdQuery && (
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              placeholder="Enter room id"
              maxLength={6}
              disabled={isLoading}
              className="w-full bg-card text-foreground placeholder:text-muted-foreground text-sm px-4 py-3 rounded-lg border border-border-strong focus:outline-none focus:border-chart-2 focus:ring-2 focus:ring-ring/40 transition disabled:opacity-50"
            />
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-linear-to-r from-chart-3 to-primary hover:from-chart-2 hover:to-primary-hover active:scale-[0.99] text-primary-foreground font-bold text-xl py-4 rounded-xl shadow-lg shadow-primary/30 flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronsRight size={22} />
            <span>Play</span>
          </button>
        </form>

        <div className="mt-8 flex items-center justify-center">
          <button
            type="button"
            onClick={handleCreateRoom}
            disabled={isLoading}
            className="bg-secondary/80 hover:bg-accent text-secondary-foreground text-sm font-semibold px-5 py-2.5 rounded-lg flex items-center gap-2 border border-border-strong transition shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <UsersRound size={20} className="text-chart-2" />
            <span>Create a room</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MonopolyLanding() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <MonopolyLandingInner />
    </Suspense>
  );
}