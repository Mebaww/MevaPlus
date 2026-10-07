
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "");

const socket = io(SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: false,
});

export function useSocket(roomId) {
  const [isConnected, setIsConnected] = useState(socket.connected);

  useEffect(() => {
    // If not connected, connect
    if (!socket.connected) {
      socket.connect();
    } else {
      setIsConnected(true);
      if (roomId) {
        socket.emit("join", roomId);
      }
    }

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

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      // Do NOT call socket.disconnect() here to avoid tearing down connection
      // for other mounted components sharing the singleton socket.
    };
  }, [roomId]);

  return { socket, isConnected };
}