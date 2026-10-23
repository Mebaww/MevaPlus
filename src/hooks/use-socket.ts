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
let cachedTokenRestaurantId: string | number | null = null;
let tokenExpiresAt = 0;

/**
 * Completely resets and disconnects any active socket session and clears cached tokens.
 * Called during user logout or tenant switch to prevent cross-tenant data leaks.
 */
export function resetSocketSession(): void {
  if (globalSocket) {
    try {
      globalSocket.disconnect();
    } catch {
      // Ignore disconnection errors during cleanup
    }
    globalSocket = null;
  }
  cachedToken = null;
  cachedTokenRestaurantId = null;
  tokenExpiresAt = 0;
  activeSubscribers = 0;
}

async function fetchSocketToken(
  expectedRoomId?: string | number | null
): Promise<string | null> {
  const isMatch =
    !expectedRoomId ||
    !cachedTokenRestaurantId ||
    String(cachedTokenRestaurantId) === String(expectedRoomId);

  if (cachedToken && Date.now() < tokenExpiresAt && isMatch) {
    return cachedToken;
  }

  try {
    const res = await fetch("/api/socket/token");
    if (!res.ok) {
      resetSocketSession();
      return null;
    }
    const data = await res.json();
    if (data?.token && data?.restaurantId) {
      cachedToken = data.token;
      cachedTokenRestaurantId = data.restaurantId;
      tokenExpiresAt = Date.now() + 10 * 60 * 60 * 1000; // 10 hours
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
      const token = await fetchSocketToken(roomId);

      // If token belongs to a different tenant, reconnect with fresh token
      if (
        cachedTokenRestaurantId &&
        roomId &&
        String(cachedTokenRestaurantId) !== String(roomId)
      ) {
        resetSocketSession();
        return;
      }

      if (!socket.connected) {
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
