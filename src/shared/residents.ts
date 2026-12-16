import type { Look } from "./gear.js";
import { dayMinutes } from "./life.js";
import { market, workshop } from "./street.js";

type Point = { x: number; z: number };
export const activities = {
  sleep: ["Спит дома", "Sleeping"],
  walk: ["В пути", "Walking"],
  eat: ["Обедает в лавке", "Eating at the market"],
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
const people: Profile[] = [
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
    start: 580,
    job: "patrol",
    look: { face: 1, skin: 0, hair: 1, top: 2, bottom: 0, hat: 3 },
  },
  {
    name: ["Тим", "Tim"],
    start: 1030,
    job: "craft",
    look: { face: 0, skin: 3, hair: 2, top: 4, bottom: 0, hat: 1 },
  },
  {
    name: ["Яна", "Jana"],
    start: 1210,
    job: "sell",
    look: { face: 2, skin: 1, hair: 0, top: 0, bottom: 2, hat: 0 },
  },
];
type Step = {
  at: number;
  place: Point;
  food: number;
  energy: number;
  activity: Activity;
};
const day = dayMinutes,
  awake = day - 480;
// A timetable contains only decisions and route corners. One real second is a game minute.
function timetable(profile: Profile, i: number) {
  const lane = -3.55 + i * 0.32;
  const home = { x: -18, z: -4.9 },
    shop = { x: market - 1.55 + i * 0.66, z: -4.82 },
    job = {
      x: (profile.job === "sell" ? market : workshop) + (i >= 3 ? 1.65 : -1.65),
      z: -4.48,
    },
    bench = { x: -5 + i * 6, z: 4.83 },
    yard = { x: -16 + i * 1.35, z: -3.8 };
  const steps: Step[] = [];
  let place = home,
    at = 0,
    food = 70,
    energy = 100;
  function spend(activity: Activity, duration: number, end = place) {
    steps.push({ at, place, activity, food, energy });
    at += duration;
    food = Math.min(
      100,
      Math.max(0, food + duration * (activity === "eat" ? 3 : -0.21)),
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
                ? 0.08
                : activity === "walk"
                  ? -0.32
                  : -0.15),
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
      const crossing = (i - 2) * 0.45;
      leg(crossing, place.z);
      leg(crossing, north ? 3.56 : lane);
    }
    leg(to.x, place.z);
    leg(to.x, to.z);
  }
  let turn = 0;
  while (at < awake - 48) {
    if (food < 40) {
      go(shop);
      spend("eat", 25);
    } else if (energy < 42) {
      go(bench);
      spend("rest", 42);
    } else {
      const stop = turn++ % 4;
      if (stop === 1) {
        go(yard);
        spend("patrol", 34);
      } else if (stop === 3) {
        go({ x: 12 + i * 5, z: -4.15 });
        spend("stroll", 23);
      } else {
        go(profile.job === "patrol" ? { x: -0.8, z: -3.2 } : job);
        spend(profile.job, 47);
      }
    }
  }
  go(home);
  if (at < awake) spend("patrol", awake - at);
  steps.push({ at, place, activity: "sleep", food, energy });
  steps.push({ at: day, place, activity: "sleep", food: 70, energy: 100 });
  return steps;
}
const routines = people.map(timetable);
export function residents(road: number, now: number) {
  return people.map((p, i) => {
    const steps = routines[i];
    const minute =
      (((now / 1000 - p.start - (road % 17) * (i + 2)) % day) + day) % day;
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
export function responder(road: number, now: number, at: Point) {
  let nearest = 9,
    id: number | undefined;
  for (const n of residents(road, now)) {
    if (n.activity === "sleep") continue;
    const d = Math.hypot(n.x - at.x, n.z - at.z);
    if (d < nearest) {
      nearest = d;
      id = n.id;
    }
  }
  return id;
}
