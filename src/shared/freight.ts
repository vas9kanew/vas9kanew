export const cargo = {
  salt: {
    name: ["Морская соль", "Sea salt"],
    source: ["Солончаки", "Salt flats"],
    price: 6,
    fee: 2,
    seconds: 20,
    bid: 11,
    limit: 12,
  },
  cocoa: {
    name: ["Какао-бобы", "Cocoa beans"],
    source: ["Южная долина", "South Valley"],
    price: 11,
    fee: 3,
    seconds: 40,
    bid: 20,
    limit: 9,
  },
  coffee: {
    name: ["Зелёный кофе", "Green coffee"],
    source: ["Высокогорье", "Highlands"],
    price: 17,
    fee: 4,
    seconds: 60,
    bid: 30,
    limit: 6,
  },
};
export type Goods = keyof typeof cargo;
export const types = Object.keys(cargo) as Goods[];
export const slots = 4,
  dailyCrates = 6;
export type Freight = { type: "freight" } & (
  | { action: "produce"; goods: Goods; clone: boolean }
  | { action: "view" }
  | { action: "order"; goods: Goods; qty: number; day: number; hub: number }
  | { action: "dispatch"; id: number; clone: boolean }
  | { action: "sell"; id: number }
);
export function validFreight(c: Freight, fields: number) {
  if (c.action === "produce")
    return (
      fields === 5 &&
      typeof c.goods === "string" &&
      Object.hasOwn(cargo, c.goods) &&
      typeof c.clone === "boolean"
    );
  if (c.action === "view") return fields === 3;
  if (c.action === "dispatch")
    return (
      fields === 5 &&
      Number.isSafeInteger(c.id) &&
      c.id > 0 &&
      c.id <= 2147483647 &&
      typeof c.clone === "boolean"
    );
  if (c.action === "sell")
    return fields === 4 && Number.isSafeInteger(c.id) && c.id > 0;
  return (
    c.action === "order" &&
    fields === 7 &&
    typeof c.goods === "string" &&
    Object.hasOwn(cargo, c.goods) &&
    [1, 2].includes(c.qty) &&
    Number.isSafeInteger(c.day) &&
    Number.isSafeInteger(c.hub)
  );
}
export type Load = {
  id: number;
  hub: number;
  goods: Goods;
  qty: number;
  paid: number;
  bid: number;
  start: number;
  due: number;
};
export type Depot = {
  day: number;
  hub: number;
  remaining: Record<Goods, number>;
  loads: Load[];
  used: number;
  plants?: import("./production.js").Plant[];
  routes?: import("./delivery.js").RouteBoard;
  last?: Load;
  notice?:
    | "unavailable"
    | "taken"
    | "expired"
    | "sent"
    | "sold"
    | "funds"
    | "full"
    | "soldout"
    | "wait"
    | "limit";
};
