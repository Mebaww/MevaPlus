"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  TypedSocket,
  UseSocketReturn,
} from "@/types/socket";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "");

const socket: TypedSocket = io(
  SOCKET_URL ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:4000"),
  {
    transports: ["websocket"],
    autoConnect: false,
  }
);

let activeSubscribers = 0;

export function useSocket(roomId?: string | number | null): UseSocketReturn {
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);

  useEffect(() => {
    activeSubscribers += 1;

    const onConnect = () => {
      setIsConnected(true);
      if (roomId) {
        socket.emit("join", roomId);
      }
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    if (socket.connected) {
      setIsConnected(true);
      if (roomId) {
        socket.emit("join", roomId);
      }
    } else {
      socket.connect();
    }

    return () => {
      activeSubscribers -= 1;
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);

      if (roomId && socket.connected) {
        socket.emit("leave", roomId);
      }

      if (activeSubscribers <= 0) {
        activeSubscribers = 0;
        socket.disconnect();
      }
    };
  }, [roomId]);

  return { socket, isConnected };
}
