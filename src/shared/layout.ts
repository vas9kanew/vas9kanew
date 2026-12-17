const base = {
  id: "room.first",
  bounds: [-3.83, 3.83, -2.55, 2.85],
  objects: {
    bed: [0.4, 3.93, -3, 1.74],
    desk: [-4, -2.5, -1.94, 1.63],
    seat: [-2.96, -1.47, -0.46, 1.03],
    cabinet: [-0.78, 0.98, -3, -1.24],
    fern: [-4, -2.89, 1.51, 2.86],
    palm: [3, 4, 1.48, 2.82],
  },
};
export type Furniture = keyof typeof base.objects;
type Offset = [number, number];
export function template(
  id: string,
  offsets: Partial<Record<Furniture, Offset>>,
) {
  const objects = { ...base.objects };
  for (const key of Object.keys(objects) as Furniture[]) {
    const [x, z] = offsets[key] ?? [0, 0];
    const [l, r, b, f] = objects[key];
    objects[key] = [l + x, r + x, b + z, f + z];
  }
  return { id, offsets, objects, bounds: base.bounds };
}
export const layout = template(base.id, {});
export const spawn = { x: -0.55, z: 0.72, shirt: 0, until: 0 };
export type Player = typeof spawn & {
  unit?: number;
  studioUnit?: number;
  studioPaid?: boolean;
  studios?: number[];
  page?: number;
  more?: boolean;
  previousSite?: number;
  car?: number;
  trip?: import("./travel.js").Trip;
  coins?: number;
  services?: import("./services.js").ServiceBoard;
  repair?: import("./services.js").Repair;
  repairReceipt?: import("./services.js").Repair;
  exchange?: import("./exchange.js").Exchange;
  production?: import("./production.js").Production;
  productionReceipt?: import("./production.js").Production;
  haul?: import("./delivery.js").Run;
  deliveryReceipt?: import("./delivery.js").Run;
  depot?: import("./freight.js").Depot;
  vacantStudios?: number;
  recommendation?: import("./lodging.js").Outcome;
  retail?: import("./demand.js").Retail;
  balance?: import("./balance/policy.js").Balance;
  citizens?: import("./residents.js").Register[];
  member?: import("./team.js").Member;
  teamError?: import("./team.js").TeamError;
  counter?: import("./kitchen.js").Counter;
  board?: import("./work.js").Board;
  retailRecord?: import("./relief.js").RecordBook;
  noCover?: number;
  shift?: import("./work.js").Shift;
  career?: import("./work.js").Career;
  receipt?: import("./market.js").Receipt;
  quote?: import("./market.js").Quote;
  pantry?: import("./market.js").Stock;
  visiting?: number;
  street?: import("./street.js").Lot[];
  parcel?: boolean;
  deliveries?: number;
  tasted?: number;
  site?: import("./estate.js").Site;
  owned?: number[];
  payment?: import("./housing.js").Payment;
  listings?: import("./housing.js").Listing[];
  lease?: import("./estate.js").Lease;

  upstairs?: boolean;
  hall?: { selected?: number; floor: number; x: number; z: number };
  wave?: number;
  reply?: number;
  name?: string;
  completed?: import("./intro.js").Job[];
  gear?: import("./gear.js").Gear;
  life?: import("./life.js").Life;
  plan?: number;
  previousPlan?: number;
  used?: Record<string, boolean>;
  storage?: Record<string, import("./flat.js").Finish>;
  decor?: import("./flat.js").Decor;
  path?: { x: number; z: number }[];
};
export type Intent =
  | import("./lodging.js").Recommendation
  | import("./freight.js").Freight
  | { type: "balance" }
  | { type: "census" }
  | import("./services.js").ServiceCommand
  | import("./exchange.js").ExchangeCommand
  | import("./team.js").TeamCommand
  | import("./kitchen.js").Kitchen
  | import("./travel.js").Travel
  | import("./growth.js").Train
  | import("./relief.js").Release
  | import("./work.js").Work
  | import("./market.js").Trade
  | import("./street.js").Outdoor
  | import("./estate.js").Estate
  | import("./building.js").HallAction
  | import("./gear.js").EquipmentAction
  | { type: "use"; key: string }
  | { type: "sleep"; key: string }
  | { type: "eat"; key: string; food: import("./food.js").Food }
  | import("./flat.js").Furnish
  | { type: "plan"; plan: number; index: number }
  | { type: "walk"; x: number; z: number }
  | { type: "shirt"; shirt: number };
export function walk(
  p: Player,
  x: number,
  z: number,
  now: number,
  plan = layout,
) {
  const [l, r, b, f] = plan.bounds;
  if (now < p.until || x < l || x > r || z < b || z > f) return null;
  const dx = x - p.x,
    dz = z - p.z;
  // Intersect the whole segment with each expanded furniture footprint.
  for (const [left, right, back, front] of Object.values(plan.objects)) {
    const a = (left - p.x) / (dx || 1e-12),
      b = (right - p.x) / (dx || 1e-12),
      c = (back - p.z) / (dz || 1e-12),
      d = (front - p.z) / (dz || 1e-12);
    if (
      Math.max(0, Math.min(a, b), Math.min(c, d)) <=
      Math.min(1, Math.max(a, b), Math.max(c, d))
    )
      return null;
  }
  return { ...p, x, z, until: now + Math.ceil(Math.hypot(dx, dz) * 360) };
}
