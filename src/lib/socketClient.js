import { io } from "socket.io-client";

let socket;

export function getSocket() {
  if (!socket) {
    socket = io(process.env.SOCKET_SERVER_URL || "http://localhost:4000", {
      transports: ["websocket"],
    });
  }
  return socket;
}
