"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import type { TypedSocket, UseSocketReturn } from "@/types/socket";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "");

let globalSocket: TypedSocket | null = null;
let activeSubscribers = 0;
let cachedToken: string | null = null;
let tokenExpiresAt = 0;

async function fetchSocketToken(): Promise<string | null> {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }
  try {
    const res = await fetch("/api/socket/token");
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.token) {
      cachedToken = data.token;
      tokenExpiresAt = Date.now() + 10 * 60 * 60 * 1000; // Cache for 10 hours
      return data.token;
    }
  } catch (err) {
    console.error("Failed to fetch socket auth token:", err);
  }
  return null;
}

function getOrCreateSocket(): TypedSocket {
  if (!globalSocket) {
    globalSocket = io(
      SOCKET_URL ||
        (typeof window !== "undefined"
          ? window.location.origin
          : "http://localhost:4000"),
      {
        transports: ["websocket"],
        autoConnect: false,
      }
    );
  }
  return globalSocket;
}

export function useSocket(roomId?: string | number | null): UseSocketReturn {
  const socket = getOrCreateSocket();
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

    const initConnection = async () => {
      if (!socket.connected) {
        const token = await fetchSocketToken();
        if (token) {
          socket.auth = { token };
        }
        socket.connect();
      } else {
        setIsConnected(true);
        if (roomId) {
          socket.emit("join", roomId);
        }
      }
    };

    initConnection();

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
  }, [roomId, socket]);

  return { socket, isConnected };
}
