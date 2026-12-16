import { ahead } from "../shared/building.js";
import {
  compactProtocol,
  room,
  type State,
  type Reply,
  type Command,
} from "../shared/world.js";
export function connect(
  slot: number,
  scope: string,
  neighbors: (list: import("../shared/building.js").Neighbor[]) => void,
  beyond: (list: import("../shared/building.js").Neighbor[]) => void,
  update: (state: State | null, busy: boolean) => void,
) {
  let here: import("../shared/building.js").Neighbor[] = [],
    there: typeof here = [];
  let socket: WebSocket,
    state: State | null = null,
    busy = true,
    delay = 800,
    timer: number;
  function retry() {
    clearTimeout(timer);
    busy = true;
    state = null;
    neighbors((here = []));
    beyond((there = []));
    update(null, true);
    window.setTimeout(open, delay);
    delay = Math.min(delay * 2, 10000);
  }
  async function open() {
    try {
      const check = await fetch("/lobby", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check", scope }),
        signal: AbortSignal.timeout(12000),
      });
      if (check.status === 401 || check.status === 403) {
        location.reload();
        return;
      }
      if (!check.ok) throw Error();
      socket = new WebSocket(
        new URL(
          "/play?slot=" + slot + "&scope=" + scope,
          location.href,
        ).href.replace(/^http/, "ws"),
        compactProtocol,
      );
      socket.onclose = retry;
      timer = window.setTimeout(() => socket.close(), 25000);
      socket.onmessage = (e) => {
        const msg: Reply = JSON.parse(e.data);
        if (
          msg.type === "neighbors" ||
          msg.type === "neighbor" ||
          msg.type === "position"
        ) {
          const apply = (list: typeof here) =>
            msg.type === "neighbors"
              ? msg.list
              : msg.type === "position"
                ? list.map((n) =>
                    n.id === msg.id ? { ...n, x: msg.x, z: msg.z } : n,
                  )
                : list.map((n) => (n.id === msg.person.id ? msg.person : n));
          if (state?.player?.hall?.floor === msg.floor)
            neighbors((here = apply(here)));
          else if (ahead(state?.player) === msg.floor)
            beyond((there = apply(there)));
          return;
        }
        if (msg.type !== "snapshot") return socket.close();
        if (state && msg.state.revision < state.revision) return;
        clearTimeout(timer);
        delay = 800;
        if (ahead(state?.player) !== ahead(msg.state.player))
          beyond((there = []));
        if (state?.player?.hall?.floor !== msg.state.player?.hall?.floor)
          here = [];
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
    if (!intent || !state || busy || socket.readyState !== WebSocket.OPEN)
      return;
    busy = true;
    update(state, true);
    socket.send(JSON.stringify({ ...intent, revision: state.revision }));
    timer = window.setTimeout(() => socket.close(), 6000);
  };
}
