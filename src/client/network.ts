import { room, type State, type Reply, type Command } from "../shared/world.js";
export function connect(update: (state: State | null, busy: boolean) => void) {
  let socket: WebSocket,
    state: State | null = null,
    busy = true,
    delay = 800,
    timer: number;
  function retry() {
    clearTimeout(timer);
    busy = true;
    state = null;
    update(null, true);
    window.setTimeout(open, delay);
    delay = Math.min(delay * 2, 10000);
  }
  async function open() {
    try {
      const r = await fetch("/session", {
        method: "POST",
        signal: AbortSignal.timeout(25000),
      });
      if (!r.ok) throw Error();
      socket = new WebSocket(
        new URL("/play", location.href).href.replace(/^http/, "ws"),
      );
      socket.onclose = retry;
      timer = window.setTimeout(() => socket.close(), 25000);
      socket.onmessage = (e) => {
        const msg: Reply = JSON.parse(e.data);
        if (msg.type !== "snapshot") return socket.close();
        if (state && msg.state.revision < state.revision) return;
        clearTimeout(timer);
        delay = 800;
        state = msg.state;
        busy = false;
        update(state, false);
      };
    } catch {
      retry();
    }
  }
  open();
  return (intent?: import("../shared/layout.js").Intent) => {
    if (!state || busy || socket.readyState !== WebSocket.OPEN) return;
    busy = true;
    update(state, true);
    socket.send(
      JSON.stringify(
        intent
          ? { ...intent, revision: state.revision }
          : ({
              type: "setLamp",
              target: room.lamp,
              on: !state.light,
              revision: state.revision,
            } satisfies Command),
      ),
    );
    timer = window.setTimeout(() => socket.close(), 6000);
  };
}
