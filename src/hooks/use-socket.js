
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = process.env.NODE_ENV === "development" ? "http://localhost:4000" : process.env.NEXT_PUBLIC_SOCKET_URL;
const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL, {
  transports: ["websocket"],
  autoConnect: false, 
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
    

    return () => {
    
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.disconnect();
    };
  }, [roomId]);

  return { socket, isConnected };
}