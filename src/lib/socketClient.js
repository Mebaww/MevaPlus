import { io } from "socket.io-client";

let socket;

export function getSocket() {
  if (!socket) {
    const url =
      process.env.NEXT_PUBLIC_SOCKET_URL ||
      process.env.SOCKET_SERVER_URL ||
      "http://localhost:4000";
    socket = io(url, {
      transports: ["websocket"],
    });
  }
  return socket;
}
