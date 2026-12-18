import { io } from "socket.io-client";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL?.trim().replace(/\/+$/, "");

export const socket = SOCKET_URL
  ? io(SOCKET_URL, { autoConnect: false })
  : io({ autoConnect: false });
