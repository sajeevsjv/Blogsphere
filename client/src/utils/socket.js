import { io } from "socket.io-client";

// One connection for the whole app. Pages subscribe/unsubscribe to events
// instead of opening (and tearing down) a new connection on every navigation.
export const socket = io(import.meta.env.VITE_API_URL, {
  transports: ["websocket", "polling"],
});
