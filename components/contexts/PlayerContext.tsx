"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type PlayerSession = {
  playerId: string;
  username: string;
  token: string;
};

type PlayerContextValue = {
  session: PlayerSession | null;
  isLoaded: boolean;
  setSession: (session: PlayerSession) => void;
  clearSession: () => void;
};

const emptySubscribe = () => () => {};

let listeners: Array<() => void> = [];
let cachedRaw: string | null = null;
let cachedSession: PlayerSession | null = null;

function subscribe(callback: () => void) {
  listeners.push(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners = listeners.filter((l) => l !== callback);
    window.removeEventListener("storage", callback);
  };
}

function notify() {
  listeners.forEach((l) => l());
}

function getSnapshot(): PlayerSession | null {
  const playerId = sessionStorage.getItem("playerId");
  const username = sessionStorage.getItem("username");
  const token = sessionStorage.getItem("token");
  const raw =
    playerId && username && token ? `${playerId}:${username}:${token}` : null;

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSession =
      playerId && username && token ? { playerId, username, token } : null;
  }

  return cachedSession;
}

const getServerSnapshot = (): PlayerSession | null => null;

const PlayerContext = createContext<PlayerContextValue | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );
  
  const isLoaded = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const setSession = ({ playerId, username, token }: PlayerSession) => {
    sessionStorage.setItem("playerId", playerId);
    sessionStorage.setItem("username", username);
    sessionStorage.setItem("token", token);
    notify();
  };

  const clearSession = () => {
    sessionStorage.removeItem("playerId");
    sessionStorage.removeItem("username");
    sessionStorage.removeItem("token");
    notify();
  };

  return (
    <PlayerContext.Provider value={{ session, isLoaded, setSession, clearSession }}>
    {children}
  </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return context;
}