import { supply } from "../market.js";
import type { Goods } from "../freight.js";

export const staples = ["oats", "berries", "vegetables"] as const;
export type Staple = (typeof staples)[number];
export type Amounts = Record<Staple, number>;
export function amounts(f: (k: Staple) => number = () => 0): Amounts {
  return {
    oats: f("oats"),
    berries: f("berries"),
    vegetables: f("vegetables"),
  };
}
export const interval = 30000,
  batch = 4,
  windowSize = 24;
export const trigger = (k: Staple) => Math.floor(supply[k] / 4);
export const capacity = (k: Staple) => Math.ceil(supply[k] / 3);
export type Area = {
  road: number;
  stock: Amounts;
  price: Amounts;
  money: number;
};
export type Funds = {
  areas: Area[];
  cash: number;
  reserve: Amounts;
  turn: number;
};
export type Move = {
  road: number;
  item: Staple;
  qty: number;
  cost: number;
  kind: "buy" | "release";
};
export type Sample = { at: number; reserve: Amounts; shelf: Amounts };
export type Raw = {
  goods: Goods;
  qty: number;
  inbound: number;
  running: boolean;
  output: number;
};
export type Balance = Funds & {
  road: number;
  at: number;
  due: number;
  history: Sample[];
  moves: (Move & { at: number })[];
  raw: Raw[];
  repairs: number;
  deliveries: number;
  unpaid: number;
  unpaidByRoad: Record<number, number>;
  openings: number;
  sales: Amounts;
  income: number;
  spent: number;
  released: number;
};

// The real scheduler and the offline planner share one deterministic rule.
// Rotate ties so a small reserve does not always go to the lowest address.
export function regulate(state: Funds) {
  const { turn } = state;
  const areas = state.areas.map((a) => ({ ...a, stock: { ...a.stock } }));
  const reserve = { ...state.reserve },
    moves: Move[] = [];
  let cash = state.cash;
  for (let i = 0; i < staples.length; i++) {
    const item = staples[(turn + i) % staples.length];
    if (!areas.length) break;
    const rotated = areas
      .slice(turn % areas.length)
      .concat(areas.slice(0, turn % areas.length));
    const low = rotated.filter((a) => a.stock[item] <= trigger(item));
    if (low.length) {
      const grants = new Map<Area, number>();
      for (let n = 0; n < batch && reserve[item] > 0; n++) {
        const a = low.sort((a, b) => a.stock[item] - b.stock[item])[0];
        if (a.stock[item] >= Math.ceil(supply[item] / 2)) break;
        reserve[item]--;
        a.stock[item]++;
        grants.set(a, (grants.get(a) ?? 0) + 1);
      }
      for (const [a, qty] of grants)
        moves.push({ road: a.road, item, qty, cost: 0, kind: "release" });
      // If the depot started empty, a well-stocked neighbour may supply
      // a purchase for the next review. Never recycle a grant in this round.
      if (grants.size) continue;
    }
    if (reserve[item] >= capacity(item)) continue;
    const source = rotated
      .filter((a) => a.stock[item] >= supply[item] && a.price[item] <= cash)
      .sort((a, b) => b.stock[item] - a.stock[item] || a.money - b.money)[0];
    if (!source) continue;
    const cost = source.price[item];
    cash -= cost;
    source.money += cost;
    source.stock[item]--;
    reserve[item]++;
    moves.push({ road: source.road, item, qty: 1, cost, kind: "buy" });
  }
  return { areas, cash, reserve, moves, turn: turn + 1 };
}

// Demand in units, ignoring individual budgets, checkout order and repricing.
// Model one shock followed by the next review, with no new production.
export function simulate(
  state: Funds,
  road: number,
  item: Staple,
  requested: number,
  unitsPerBuyer = 1,
) {
  const before = state.areas.find((a) => a.road === road)!;
  const taken = Math.min(requested, before.stock[item]),
    left = before.stock[item] - taken;
  const after = regulate({
    ...state,
    areas: state.areas.map((a) =>
      a.road !== road
        ? a
        : {
            ...a,
            money: a.money + taken * a.price[item],
            stock: { ...a.stock, [item]: left },
          },
    ),
  });
  const stock = after.areas.find((a) => a.road === road)!.stock[item];
  const aid = Math.max(0, stock - left),
    pending = requested - taken;
  return {
    taken,
    left,
    aid,
    stock,
    pending,
    missing: Math.max(
      0,
      pending - Math.min(stock, Math.ceil(pending / unitsPerBuyer)),
    ),
    remaining: after.reserve[item],
  };
}
