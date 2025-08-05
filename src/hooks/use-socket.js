// src/hooks/use-socket.js
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

// Create a single, external socket instance. This is a singleton.
// It's the cleanest way to ensure there's only one connection.
const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: false, // Prevents automatic connection on load
});

export function useSocket(roomId) {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Manually connect the socket when the component mounts
    if (!socket.connected) {
      socket.connect();
    }

    // Event listeners to manage the connection state
    const onConnect = () => {
      setIsConnected(true);
      console.log(`✅ Socket connected with ID: ${socket.id}`);
      // Emit the 'join' event as soon as we connect
      if (roomId) {
        socket.emit("join", roomId);
        console.log(`✅ Joined room: ${roomId}`);
      }
    };
    
    const onDisconnect = () => {
      setIsConnected(false);
      console.log(`❌ Socket disconnected.`);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    
    // Cleanup function
    return () => {
      // Disconnect the socket when the last component using it unmounts
      // We also clean up the listeners
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.disconnect();
    };
  }, [roomId]);

  return { socket, isConnected };
}