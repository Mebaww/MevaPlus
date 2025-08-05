// A more robust `useSocket` hook
import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

let socketInstance;

export function useSocket(roomId) {
  const isMounted = useRef(false);

  useEffect(() => {
    // Only run this logic once when the hook is first used
    if (!isMounted.current) {
      if (!socketInstance) {
        socketInstance = io(process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000", {
          transports: ["websocket"],
        });
      }
      isMounted.current = true;
    }

    // Join the specified room
    if (socketInstance && roomId) {
      // Wait for the socket to connect before joining
      if (socketInstance.connected) {
          socketInstance.emit("join", roomId);
          console.log(`✅ Joined room: ${roomId}`);
      } else {
          // Listen for the 'connect' event and then join the room
          socketInstance.on('connect', () => {
              socketInstance.emit("join", roomId);
              console.log(`✅ Joined room (on connect): ${roomId}`);
          });
      }
    }

    return () => {
      // Leave the room on component unmount
      if (socketInstance && roomId) {
        socketInstance.emit("leave", roomId);
        console.log(`👋 Left room: ${roomId}`);
      }
    };
  }, [roomId]);

  return socketInstance;
}