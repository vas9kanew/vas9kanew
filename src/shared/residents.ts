import { commuteCost } from "./lodging.js";
import { quoteTrip } from "./travel.js";
import type { Look } from "./gear.js";
import { dayMinutes } from "./life.js";
import { market, workshop } from "./street.js";

type Point = { x: number; z: number };
export const activities = {
  hike: ["Пешком между кварталами", "Walking between districts"],
  bus: ["В автобусе", "On the bus"],
  wait: ["Ждёт автобус", "At the bus stop"],
  buy: ["Покупает продукты", "Shopping"],
  sleep: ["Спит дома", "Sleeping"],
  walk: ["В пути", "Walking"],
  eat: ["Перерыв в лавке", "Market break"],
  rest: ["Отдыхает в сквере", "Resting in the park"],
  sell: ["Работает в лавке", "At the market"],
  craft: ["В мастерской", "At the workshop"],
  patrol: ["Обходит двор", "Checking the yard"],
  stroll: ["На прогулке", "Out for a stroll"],
} as const;
type Activity = keyof typeof activities;
type Profile = {
  name: [string, string];
  start: number;
  job: "sell" | "craft" | "patrol";
  look: Look;
};
export const people: Profile[] = [
  {
    name: ["Мира", "Mira"],
    start: 360,
    job: "sell",
    look: { face: 0, skin: 1, hair: 3, top: 1, bottom: 1, hat: 0 },
  },
  {
    name: ["Лев", "Leo"],
    start: 430,
    job: "craft",
    look: { face: 2, skin: 2, hair: 2, top: 3, bottom: 2, hat: 2 },
  },
  {
    name: ["Соня", "Sonia"],
    start: 455,
    job: "patrol",
    look: { face: 1, skin: 0, hair: 1, top: 2, bottom: 0, hat: 3 },
  },
  {
    name: ["Тим", "Tim"],
    start: 490,
    job: "craft",
    look: { face: 0, skin: 3, hair: 2, top: 4, bottom: 0, hat: 1 },
  },
  {
    name: ["Яна", "Jana"],
    start: 1030,
    job: "sell",
    look: { face: 2, skin: 1, hair: 0, top: 0, bottom: 2, hat: 0 },
  },

  {
    name: ["Илья", "Ilya"],
    start: 465,
    job: "sell",
    look: { face: 2, skin: 1, hair: 0, top: 4, bottom: 2, hat: 1 },
  },
  {
    name: ["Ника", "Nika"],
    start: 425,
    job: "craft",
    look: { face: 0, skin: 3, hair: 3, top: 2, bottom: 1, hat: 0 },
  },
  {
    name: ["Марк", "Mark"],
    start: 1140,
    job: "patrol",
    look: { face: 1, skin: 2, hair: 2, top: 3, bottom: 2, hat: 1 },
  },
];
const names: Profile["name"][][] = [
  [
    ["Лада", "Lada"],
    ["Ян", "Yan"],
    ["Аня", "Anya"],
    ["Олег", "Oleg"],
    ["Зоя", "Zoya"],
    ["Глеб", "Gleb"],
    ["Вера", "Vera"],
    ["Пётр", "Peter"],
  ],
  [
    ["Ира", "Ira"],
    ["Макс", "Max"],
    ["Ася", "Asya"],
    ["Юра", "Yura"],
    ["Лиза", "Lisa"],
    ["Даня", "Dan"],
    ["Ева", "Eva"],
    ["Кир", "Kir"],
  ],
];
const blocks = [
  people,
  ...names.map((list, k) =>
    people.map((p, i) => ({
      ...p,
      name: list[i],
      look: {
        ...p.look,
        hair: (p.look.hair + k + 1) % 4,
        top: (p.look.top + k + 1) % 5,
      },
    })),
  ),
];
export const locals = (road: number) => blocks[(road - 1) % 3];
export const workplace = (home: number, i: number) =>
  [1, 3, 6].includes(i) ? (home % 3 === 0 ? home - 2 : home + 1) : home;
export const firstMinute = (home: number, i: number) =>
  people[i].start + (home % 3) * 18;
type Step = {
  at: number;
  place: Point;
  food: number;
  energy: number;
  activity: Activity;
  away: boolean;
};
const day = dayMinutes;
// A timetable contains only decisions and route corners. One real second is a game minute.
function timetable(profile: Profile, i: number, walkMinutes = 0) {
  let away = false;
  const lane = -3.55 + i * 0.17;
  const home = { x: -18, z: -4.9 },
    shop = { x: market - 1.55 + i * 0.42, z: -4.82 },
    job = {
      x:
        (profile.job === "patrol"
          ? -17
          : profile.job === "sell"
            ? market
            : workshop) +
        (i - 3) * 0.52,
      z: -4.48,
    },
    bench = { x: -5 + (i % 5) * 6, z: 4.83 },
    yard = { x: -16 + i * 1.35, z: -3.8 };
  const steps: Step[] = [];
  let place = home,
    at = 0,
    food = 70,
    energy = 100;
  function spend(activity: Activity, duration: number, end = place) {
    steps.push({ at, place, activity, food, energy, away });
    at += duration;
    food = Math.min(
      100,
      Math.max(5, food + duration * (activity === "eat" ? 3 : -0.12)),
    );
    energy = Math.min(
      100,
      Math.max(
        0,
        energy +
          duration *
            (activity === "rest"
              ? 1.22
              : activity === "eat"
                ? 0.55
                : activity === "walk"
                  ? -0.32
                  : -0.11),
      ),
    );
    place = end;
  }
  function leg(x: number, z: number) {
    const distance = Math.hypot(place.x - x, place.z - z);
    if (distance > 0.001) spend("walk", distance * 0.47, { x, z });
  }
  function go(to: Point) {
    if (place.z === to.z && place.x === to.x) return;
    const north = place.z < 0;
    leg(place.x, north ? lane : 3.56);
    if (north !== to.z < 0) {
      const crossing = (i - 3.5) * 0.34;
      leg(crossing, place.z);
      leg(crossing, north ? 3.56 : lane);
    }
    leg(to.x, place.z);
    leg(to.x, to.z);
  }
  function ride() {
    go({ x: -12 + ((i % 3) - 1) * 0.6, z: -4.3 });
    if (walkMinutes) {
      spend("hike", walkMinutes);
      away = !away;
      return;
    }
    spend("wait", 18 - ((at + profile.start) % 18) + 4);
    at = Math.round(at);
    spend("bus", 15);
    away = !away;
  }
  const commuter = workplace(1, i) !== 1;
  if (commuter) ride();
  go(job);
  const start = at;
  function rounds(duration: number) {
    const end = at + duration;
    let stop = 0;
    while (end - at > 40) {
      spend(profile.job, 12 + (i % 4));
      const offset = (profile.job === "patrol" ? 13 : 6) + (stop++ % 3);
      go({ x: job.x + (profile.job === "craft" ? -offset : offset), z: -4.1 });
      spend(profile.job, 4);
      go(job);
    }
    spend(profile.job, end - at);
  }
  rounds(180);
  go(shop);
  spend("eat", 28);
  go(job);
  rounds(195);
  const finish = at;
  go(shop);
  const purchase = at;
  spend("buy", 15);
  if (commuter) ride();
  go(bench);
  spend("rest", 42);
  go(yard);
  spend("stroll", 22);
  go(shop);
  const supper = at;
  spend("eat", 20);
  go({ x: 9 + (i % 4) * 3, z: 4.1 });
  spend("stroll", 25);
  go(bench);
  spend("rest", 35);
  go(home);
  steps.push({ at, place, activity: "sleep", food, energy, away });
  steps.push({
    at: day,
    place,
    activity: "sleep",
    food: 70,
    energy: 100,
    away,
  });
  return { steps, start, finish, purchase, supper };
}
export const routines = people.map((p, i) => timetable(p, i));
const walks = new Map<number, ReturnType<typeof timetable>>();
export function routine(home: number, i: number) {
  const work = workplace(home, i);
  if (home === work || commuteCost(home, work)) return routines[i];
  const minutes = quoteTrip(home, work, "walk").seconds;
  const key = minutes * people.length + i;
  if (!walks.has(key)) walks.set(key, timetable(people[i], i, minutes));
  return walks.get(key)!;
}
export function residents(road: number, now: number) {
  return locals(road).map((p, i) => {
    const { steps } = routine(road, i);
    const minute = (((now / 1000 - firstMinute(road, i)) % day) + day) % day;
    let a = 0,
      b = steps.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (steps[m].at <= minute) a = m;
      else b = m;
    }
    const from = steps[a],
      to = steps[b],
      t = (minute - from.at) / (to.at - from.at);
    const lerp = (x: number, y: number) => x + (y - x) * t;
    const moving = from.activity === "walk";
    return {
      id: -1 - i,
      home: road,
      room: i + 1,
      work: workplace(road, i),
      road: from.away ? workplace(road, i) : road,
      job: p.job,
      name: p.name,
      look: p.look,
      activity: from.activity,
      x: lerp(from.place.x, to.place.x),
      z: lerp(from.place.z, to.place.z),
      heading: moving
        ? Math.atan2(to.place.x - from.place.x, to.place.z - from.place.z)
        : from.activity === "rest"
          ? Math.PI
          : 0,
      stride: moving ? Math.sin((minute - from.at) * 12) : 0,
      food: Math.round(lerp(from.food, to.food)),
      energy: Math.round(lerp(from.energy, to.energy)),
    };
  });
}
export const outsideResident = (n: { activity: Activity }) =>
  n.activity !== "sleep" && n.activity !== "bus" && n.activity !== "hike";
export function crowd(road: number, now: number) {
  const prev = road % 3 === 1 ? road + 2 : road - 1;
  const own = residents(road, now).filter((n) => n.road === road);
  const guests = residents(prev, now)
    .filter((n) => n.road === road)
    .map((n) => ({ ...n, id: n.id - 20 }));
  return [...own, ...guests];
}
export function responder(road: number, now: number, at: Point) {
  let nearest = 9,
    id: number | undefined;
  for (const n of crowd(road, now)) {
    if (!outsideResident(n)) continue;
    const d = Math.hypot(n.x - at.x, n.z - at.z);
    if (d < nearest) {
      nearest = d;
      id = n.id;
    }
  }
  return id;
}
export const output = {
  sell: "oats",
  craft: "vegetables",
  patrol: "berries",
} as const;
export type Register = {
  diary?: import("./day.js").Diary;
  due?: number;
  reserved?: number;
  relief?: import("./relief.js").Relief;
  covers?: number;
  assignment?: import("./sidejob.js").Assignment;
  action?: "extra" | "start" | "cover" | "purchase" | "finish" | "supper";
  rental?: import("./lodging.js").Rental;
  decision?: Omit<import("./demand.js").Decision, "nutrition">;
  supplied?: import("./food.js").Food;
  cash: number;
  home: number;
  room: number;
  work: number;
  shifts: number;
  units: number;
  purchases: number;
  meal?: import("./food.js").Food;
  unpaid?: boolean;
};
