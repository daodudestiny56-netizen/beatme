import type { ClientMessage, ServerMessage } from "@beatme/shared";

type Listener = (message: ServerMessage) => void;
export type SocketStatus = "connecting" | "open" | "closed";

/**
 * One WebSocket to the game server, shared by the whole app. It reconnects with backoff and
 * re-joins every game it was in, so a dropped phone connection recovers by itself.
 */
class GameSocket {
  private socket: WebSocket | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly statusListeners = new Set<(status: SocketStatus) => void>();
  private readonly joined = new Set<string>();
  private readonly outbox: ClientMessage[] = [];
  private retry = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  status: SocketStatus = "closed";

  private url() {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${location.host}/api/ws`;
  }

  private setStatus(status: SocketStatus) {
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status));
  }

  connect() {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) return;
    this.setStatus("connecting");
    const socket = new WebSocket(this.url());
    this.socket = socket;
    socket.onopen = () => {
      this.retry = 0;
      this.setStatus("open");
      for (const gameId of this.joined) socket.send(JSON.stringify({ type: "join", gameId }));
      for (const message of this.outbox.splice(0)) socket.send(JSON.stringify(message));
    };
    socket.onmessage = (event: MessageEvent<string>) => {
      const message = JSON.parse(event.data) as ServerMessage;
      this.listeners.forEach((listener) => listener(message));
    };
    socket.onclose = () => {
      this.socket = null;
      this.setStatus("closed");
      if (this.joined.size === 0) return;
      // Back off 0.5 s, 1 s, 2 s... up to 8 s.
      const delay = Math.min(8_000, 500 * 2 ** this.retry++);
      this.timer = setTimeout(() => this.connect(), delay);
    };
  }

  send(message: ClientMessage) {
    if (message.type === "join") this.joined.add(message.gameId);
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
    else {
      if (message.type !== "join") this.outbox.push(message);
      this.connect();
    }
  }

  leave(gameId: string) {
    this.joined.delete(gameId);
    if (this.joined.size === 0) {
      if (this.timer) clearTimeout(this.timer);
      this.socket?.close();
    }
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  onStatus(listener: (status: SocketStatus) => void) {
    this.statusListeners.add(listener);
    return () => void this.statusListeners.delete(listener);
  }
}

export const gameSocket = new GameSocket();
