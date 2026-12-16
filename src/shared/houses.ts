// Stable catalogue order. The first five entries are detached houses.
export const houses = [
  {
    ru: "Сосновый",
    en: "Pine Lodge",
    forms: [0, 10, 16],
    wall: 0xffdeb0,
    roof: 0x37665d,
    extra: 2,
  },
  {
    ru: "Ласточка",
    en: "Swallow",
    forms: [1, 2, 3, 4, 5],
    wall: 0xffedcd,
    roof: 0xad5236,
    extra: 3,
  },
  {
    ru: "Патио",
    en: "Patio",
    forms: [8, 9, 13, 11, 12],
    wall: 0xffd4ae,
    roof: 0xc96d45,
    extra: 2,
  },
  {
    ru: "Сканди",
    en: "Nord",
    forms: [6, 7, 14, 15, 20, 21],
    wall: 0xa7c1c0,
    roof: 0x364d62,
    extra: 3,
  },
  {
    ru: "Панорама",
    en: "Vista",
    forms: [17, 18, 19],
    wall: 0xfff2d6,
    roof: 0x546a70,
    extra: 2,
  },
  {
    ru: "Бульвар",
    en: "Boulevard",
    forms: [0, 10, 16, 1, 2, 3],
    wall: 0xefd4a7,
    roof: 0x456665,
    extra: 2,
  },
  {
    ru: "Дворы",
    en: "Courts",
    forms: [4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15],
    wall: 0xd78a60,
    roof: 0x604d45,
    extra: 2,
  },
  {
    ru: "Террасы",
    en: "Terraces",
    forms: [17, 18, 19, 20, 21],
    wall: 0xe3e9da,
    roof: 0x416078,
    extra: 3,
  },
];
export const studio = 20000;
export const detached = (plan = studio) => plan >= 100000 && plan < 600000;
export const mixed = (plan = 0) =>
  plan >= 900500 && plan <= 900703 && plan % 100 < 4;
export const isStudio = (plan?: number) =>
  plan === studio || (mixed(plan) && plan! % 100 === 0);
export const blockPlan = (kind: number, door = 0) => 900000 + kind * 100 + door;
export function project(plan: number) {
  if (mixed(plan)) {
    const kind = Math.floor((plan - 900000) / 100);
    return {
      kind,
      base: plan,
      form: -2,
      tier: 0,
      improved: false,
      expanded: false,
      house: houses[kind],
    };
  }
  const code = Math.floor(plan / 100000),
    base = code ? plan % 20000 : plan;
  const form = base === studio ? -1 : Math.floor(base / 720);
  const kind = code
    ? code - 1
    : form === -1
      ? 5
      : houses.findIndex((h, i) => i >= 5 && h.forms.includes(form));
  const tier = code ? Math.floor((plan % 100000) / 20000) : 0;
  return {
    base,
    form,
    kind,
    tier,
    improved: !!(tier & 1),
    expanded: !!(tier & 2),
    house: houses[kind],
  };
}
export function projectId(
  kind: number,
  form: number,
  order: number,
  tier: number,
) {
  const base = form * 720 + order;
  return kind >= 5 && tier === 0
    ? base
    : (kind + 1) * 100000 + tier * 20000 + base;
}
export function validProject(plan: number) {
  if (!Number.isSafeInteger(plan) || plan < 0) return false;
  if (mixed(plan) || plan === studio) return true;
  const { kind, form, base, tier, house } = project(plan);
  return (
    !!house &&
    tier < 4 &&
    house.forms.includes(form) &&
    projectId(kind, form, base % 720, tier) === plan
  );
}
export function shellId(plan = studio) {
  const { form, tier, kind } = project(plan);
  return [kind, form, tier].join("-");
}
