import { io } from "socket.io-client";

const SERVER_URL = (
  process.env.NEXT_PUBLIC_SERVER_URL ??
  (process.env.NODE_ENV === "development" ? "http://localhost:8080" : undefined)
)
  ?.trim()
  .replace(/\/+$/, "");

export const socket = SERVER_URL
  ? io(SERVER_URL, { autoConnect: false })
  : io({ autoConnect: false });
