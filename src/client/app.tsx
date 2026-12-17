import { FreightPanel } from "./freight.js";
import { CityLife } from "./citylife.js";
import { Exchange, type Selection } from "./exchange.js";
import { districtName } from "../shared/travel.js";
import { roadNumber } from "../shared/street.js";
import { Address } from "./address.js";
import { Journey } from "./journey.js";
import { profile } from "../shared/growth.js";
import { caloriesPerDay } from "../shared/life.js";
import { preference, remember } from "./preferences.js";
import { isStudio } from "../shared/houses.js";
import { project, detached } from "../shared/houses.js";
import { residence, numberOf } from "../shared/building.js";
import { Landing } from "./landing.js";
import type { Neighbor } from "../shared/building.js";
import { Lobby, Guide } from "./lobby.js";
import { jobs, progress, type Job } from "../shared/intro.js";
import { Inventory, TakeButton } from "./inventory.js";
import { gear, bonus } from "../shared/gear.js";
import { pantry } from "../shared/market.js";
import { Fridge } from "./fridge.js";
import {
  comfort,
  mood,
  foods,
  vitaminNames,
  type Food,
} from "../shared/food.js";
import { capacity, gameTime, lifeAt } from "../shared/life.js";
import { actions, things, approach } from "../shared/actions.js";
import { Decorator } from "./decor.js";
import { type Player } from "../shared/layout.js";
import { type Furnish } from "../shared/flat.js";
import { Editor } from "./editor.js";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { view } from "./view.js";
import { connect } from "./network.js";
import { language, locales } from "./locale.js";
import "./style.css";

import { Team } from "./team.js";
const paths = {
  cargo: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5",
  exchange: "M2 7H22V20H2ZM8 7V4H16V7M2 12H22M11 12V14H13V12",
  team: "M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7M17 14q5 1 5 7",
  bag: "M5 20V9a7 7 0 0 1 14 0v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1ZM8 20v-6h8v6M10 8h4",
  room: "M3 3h18v18H3zM11 3v8H3M15 14h6M11 17v4",
  decor:
    "M5 12V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M5 18v2m14-2v2M3 18v-6a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6z",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  menu: "M4 6h16M4 12h16M4 18h16",
  sun: "M2 17h20 M5 20h14 M6 17a6 6 0 0 1 12 0 M12 3v4 M2 8l3 3 M22 8l-3 3 M6 4l1 2 M18 4l-1 2",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  reset: "M3 9V4m0 5h5 M3 9a9 9 0 1 1 .3 7 M12 9v6m-3-3h6",
  lamp: "M8 3h8l4 11H4L8 3Z M12 14v7m-4 0h8m1-7v3",
  close: "M5 5l14 14M5 19 19 5",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}
function App({
  slot,
  scope,
  guest,
  intro,
}: {
  intro: boolean;
  slot: number;
  scope: string;
  guest: boolean;
}) {
  const [expanded, expand] = useState(false),
    [tools, openTools] = useState(false);
  useEffect(() => {
    if (!tools) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") openTools(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [tools]);
  const [offerDue, setOfferDue] = useState(false);
  const previouslyComplete = useRef<boolean | undefined>(undefined);
  const offer = useRef<HTMLDialogElement>(null);
  function register() {
    location.hash = "register";
    location.reload();
  }
  const [lang, choose] = useState(() =>
    language(preference("lang"), navigator.language),
  );
  const [high, quality] = useState(() => preference("quality") !== "low");
  const [status, change] = useState<"connecting" | "lost" | "error" | null>(
    "connecting",
  );
  const [light, set] = useState(true),
    [busy, lock] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null),
    settings = useRef<HTMLDialogElement>(null);
  const scene = useRef<ReturnType<typeof view> | null>(null),
    act = useRef<(intent?: import("../shared/layout.js").Intent) => void>(
      () => {},
    );
  const [savedJob, saveJob] = useState<Selection>();
  const [exchange, showExchange] = useState<boolean | "services">(false);
  const [yard, showYard] = useState(false);
  const [city, showCity] = useState<boolean | "housing">(false);
  const [team, showTeam] = useState(false);
  const [mail, mailbox] = useState(false);
  const requestedSite = useRef(0);
  function inspect(id: number) {
    requestedSite.current = id;
    act.current({ type: "estate", action: "open", site: id, value: 0 });
  }
  const [editing, edit] = useState(false),
    [plan, choosePlan] = useState(0);
  const [placement, place] = useState<{ index: number; kind: string } | null>(
    null,
  );
  const [decorating, decorate] = useState(false);
  const [resident, updateResident] = useState<Player>({
    x: 0,
    z: 0,
    shirt: 0,
    until: 0,
    plan: 0,
  });
  const saving = useRef<Furnish | null>(null);
  const [failed, fail] = useState(false);
  const [panel, setPanel] = useState<"bag" | "cooler" | "mirror" | null>(null);
  const [top, mode] = useState(true);
  const clock = useRef({ server: Date.now(), local: performance.now() });
  const [now, setNow] = useState(Date.now);
  const { phase, hour, minute } = gameTime(now);
  const life = lifeAt(resident.life, now);
  const sleeping = life.sleepUntil > now;
  const ru = lang === "ru";
  const [notice, notify] = useState("");
  function guide(job: Job) {
    if (job === "walk") return;
    if (job === "snack") {
      setPanel("cooler");
      return;
    }
    if (!ready || effectiveBusy) {
      notify(
        ru ? "Дождись остановки героя." : "Wait for your character to stop.",
      );
      return;
    }
    const kind = job === "dress" ? "chest" : job === "sleep" ? "bed" : "fridge";
    const target = things(resident)
      .filter((o) => o.kind === kind)
      .sort((a, b) => a.distance - b.distance)[0];
    if (target?.near) {
      if (kind === "fridge") interact.current({ type: "use", key: target.key });
      if (kind === "chest") setPanel("mirror");
      if (kind === "bed") notify(ru ? "Нажми «Лечь спать»." : "Choose Sleep.");
      return;
    }
    const dest = target && approach(resident, target.key);
    if (dest) interact.current({ type: "walk", x: dest.x, z: dest.z });
    else
      notify(
        ru
          ? "Проверь проход и мебель в «Обстановке»."
          : "Check paths and furniture in Decor.",
      );
  }
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(""), 4000);
      return () => clearTimeout(id);
    }
  }, [notice]);
  const [fridge, openFridge] = useState<string | null>(null);
  const [moodHelp, showMoodHelp] = useState(false);
  const journey = useRef<HTMLDialogElement>(null);
  const stats = profile({ ...resident, life });
  const done = progress({ ...resident, life });
  const complete = done.size === jobs.length;
  const next = jobs.find((j) => !done.has(j[0]));
  const startingTask = useRef<Job | undefined>(undefined);
  useEffect(() => {
    if (!status && next && !startingTask.current)
      startingTask.current = next[0];
  }, [status, next]);
  // Show the offer only on the transition, never on a restored snapshot.
  useEffect(() => {
    if (status || !guest) return;
    if (previouslyComplete.current === false && complete) setOfferDue(true);
    previouslyComplete.current = complete;
  }, [status, guest, complete]);
  useEffect(() => {
    if (
      guest &&
      complete &&
      offerDue &&
      !panel &&
      !fridge &&
      !status &&
      !sleeping &&
      !busy &&
      !editing &&
      !decorating &&
      !document.querySelector("dialog[open]")
    )
      offer.current?.showModal();
  }, [
    guest,
    complete,
    offerDue,
    panel,
    fridge,
    status,
    sleeping,
    busy,
    editing,
    decorating,
    now,
  ]);
  useEffect(() => {
    openTools(false);
    setPanel(null);
    openFridge(null);
    decorate(false);
    edit(false);
    if (!resident.hall) showNeighbors([]);
  }, [resident.hall?.floor]);
  const equipment = gear(resident);
  const styleBonus = bonus(equipment.look);
  const feeling = mood(life.nutrition, life.hunger, life.energy, styleBonus);
  const interact = useRef<
    (intent?: import("../shared/layout.js").Intent) => void
  >(() => {});
  const effectiveBusy = busy || sleeping || (resident.trip?.end ?? 0) > now;
  useEffect(() => {
    let timer: number;
    const tick = () =>
      setNow(clock.current.server + performance.now() - clock.current.local);
    function resume() {
      window.clearInterval(timer);
      if (!document.hidden) {
        tick();
        timer = window.setInterval(tick, 500);
      }
    }
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  useEffect(() => scene.current?.time(phase), [phase]);

  const label = (
    lang === "ru"
      ? ["Утро", "День", "Вечер", "Ночь"]
      : ["Morning", "Day", "Evening", "Night"]
  )[phase];
  const t = locales[lang];

  const [neighbors, showNeighbors] = useState<Neighbor[]>([]);
  const [ready, arrived] = useState(false);
  useEffect(() => {
    if (
      savedJob &&
      resident.hall?.floor === 0 &&
      ready &&
      !effectiveBusy &&
      !status &&
      !resident.shift &&
      !exchange
    )
      showExchange(true);
  }, [savedJob, resident, ready, effectiveBusy, status, exchange]);
  const available = React.useMemo(
    () =>
      ready && !resident.hall
        ? things(resident)
            .filter((o) => o.near)
            .sort((a, b) => a.distance - b.distance)
        : [],
    [ready, resident],
  );
  const fridgeNearby = available.some(
    (o) => o.key === fridge && o.kind === "fridge",
  );
  useEffect(() => {
    if (fridge && (!fridgeNearby || sleeping || status)) openFridge(null);
  }, [fridge, fridgeNearby, sleeping, status]);
  interact.current = (intent) => {
    if (effectiveBusy || !intent) return;
    if (
      intent.type === "use" &&
      available.some((o) => o.key === intent.key && o.kind === "fridge")
    ) {
      openFridge(intent.key);
      if (!resident.used?.[intent.key]) act.current(intent);
      return;
    }
    act.current(intent);
  };
  useEffect(() => {
    try {
      scene.current = view(
        canvas.current!,
        (i) => interact.current(i),
        arrived,
        intro,
      );
    } catch (e) {
      console.error(e);
      change("error");
      return;
    }
    scene.current.time(phase);
    act.current = connect(
      slot,
      scope,
      (list) => {
        showNeighbors(list);
        scene.current?.visitorsHere(list);
      },
      (list) => {
        scene.current?.beyond(list);
      },
      (state, b) => {
        lock(b);
        if (b && state) return;
        if (state?.serverNow && !b) {
          clock.current = { server: state.serverNow, local: performance.now() };
          setNow(state.serverNow);
        }
        if (!state) return change("lost");
        change(null);
        scene.current?.light(state.light);
        set(state.light);
        if (
          (state.player?.haul && !state.player.haul.clone) ||
          (state.player?.production && !state.player.production.clone)
        )
          showYard(true);
        if (state.player?.repair && !state.player.repair.clone)
          showExchange(true);
        updateResident(
          state.player?.plan === undefined
            ? { x: 0, z: 0, shirt: state.player?.shirt ?? 0, until: 0, plan: 0 }
            : state.player,
        );
        if (!b && requestedSite.current) {
          if (state.player?.site?.id === requestedSite.current) {
            mailbox(false);
            edit(true);
          } else
            notify(lang === "ru" ? "Дом недоступен" : "Building unavailable");
          requestedSite.current = 0;
        }
        if (!b && saving.current) {
          const { room, finish } = saving.current;
          const stored = state.player?.decor?.[room];
          if (
            stored?.paint === finish.paint &&
            stored.floor === finish.floor &&
            JSON.stringify(stored.items) === JSON.stringify(finish.items)
          ) {
            decorate(false);
            place(null);
          } else fail(true);
          saving.current = null;
        }
        choosePlan(state.player?.plan ?? 0);

        scene.current?.player(state.player ?? undefined, state.serverNow);
      },
    );
  }, []);
  useEffect(() => {
    remember("lang", lang);
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang]);
  useEffect(() => {
    remember("quality", high ? "high" : "low");
    scene.current?.quality(high);
  }, [high]);
  return (
    <main
      data-tools={tools}
      className={resident.hall ? "in-hall" : sleeping ? "sleeping" : undefined}
    >
      <canvas ref={canvas} aria-label={t.place} />
      <header>
        <div className="mark" aria-label={label}>
          <span aria-hidden="true">{["◒", "☀", "◓", "☾"][phase]}</span>
          {String(hour).padStart(2, "0")}:{String(minute).padStart(2, "0")}
        </div>
        <div>
          <small>
            {resident.hall?.floor === 0
              ? districtName(roadNumber(resident), ru)
              : detached(plan)
                ? project(plan).house[lang]
                : resident.hall
                  ? ru
                    ? "За дверью"
                    : "Beyond the door"
                  : isStudio(plan)
                    ? ru
                      ? "Студия"
                      : "Studio"
                    : resident.unit
                      ? project(plan).house[lang] +
                        " №" +
                        numberOf(
                          residence(resident).floor,
                          residence(resident).door,
                        )
                      : t.place}
          </small>
          <div className="hero-name">
            <h1>{resident.name}</h1>
            <button
              className="level-tag"
              onClick={() => journey.current?.showModal()}
              aria-label={ru ? "Свой путь" : "My journey"}
            >
              ✦ {stats.level}
              {stats.free > 0 ? " +" : ""}
            </button>
          </div>
        </div>
      </header>
      <button
        className="tool-toggle"
        aria-expanded={tools}
        aria-label={ru ? "Меню квартиры" : "Home menu"}
        onClick={() => {
          expand(false);
          openTools(!tools);
        }}
      >
        <Icon name={tools ? "close" : "menu"} />
      </button>
      <Journey
        modal={journey}
        ru={ru}
        player={{ ...resident, life }}
        busy={effectiveBusy || !!resident.shift || !!status}
        send={(a) => act.current(a)}
      />
      <dialog className="join" ref={offer} onClose={() => setOfferDue(false)}>
        <small>{ru ? "Первый день" : "First day"} · 6/6</small>
        <h2>{ru ? "С новосельем!" : "Welcome home!"}</h2>
        <p>
          {ru
            ? "Создай аккаунт, чтобы сохранить героя, квартиру и все вещи и продолжить с другого устройства."
            : "Create an account to keep your character, home and items across devices."}
        </p>
        <button className="action" onClick={register}>
          {ru ? "Зарегистрироваться" : "Register"}
        </button>
        <button
          onClick={() => {
            setOfferDue(false);
            offer.current?.close();
          }}
        >
          {ru ? "Позже" : "Later"}
        </button>
      </dialog>
      {!status && (
        <aside
          className="life"
          data-open={expanded}
          aria-label={ru ? "Состояние героя" : "Character status"}
        >
          <button
            className="vitals"
            aria-label={ru ? "Показатели" : "Vitals"}
            aria-expanded={expanded}
            onClick={() => {
              openTools(false);
              expand(!expanded);
            }}
          >
            {expanded ? (
              ru ? (
                "Свернуть  ⌃"
              ) : (
                "Collapse  ⌃"
              )
            ) : (
              <>
                <span>♥</span>
                {Math.round(life.health)}%
                <span className="micro">
                  {[100 - life.hunger, life.energy, feeling.value].map(
                    (v, i) => (
                      <i key={i} style={{ width: Math.max(5, v) + "%" }} />
                    ),
                  )}
                </span>
                ⌄
              </>
            )}
          </button>
          {expanded && (
            <>
              {" "}
              {(
                [
                  [100 - life.hunger, ru ? "Сытость" : "Satiety"],
                  [life.energy, ru ? "Энергия" : "Energy"],
                  [life.health, ru ? "Здоровье" : "Health"],
                ] as const
              ).map(([value, title]) => (
                <label key={title}>
                  {title} <b>{Math.round(value)}%</b>
                  <meter min={0} max={100} value={value} />
                </label>
              ))}
              <div className="mood-line">
                <span id="mood-label">{ru ? "Настроение" : "Mood"}</span>
                <button
                  type="button"
                  aria-label={
                    ru ? "Почему такое настроение?" : "What affects mood?"
                  }
                  aria-expanded={moodHelp}
                  aria-controls={moodHelp ? "mood-help" : undefined}
                  onClick={() => showMoodHelp(!moodHelp)}
                >
                  ?
                </button>
                <b>{feeling.value}%</b>
                <meter
                  aria-labelledby="mood-label"
                  min={0}
                  max={100}
                  value={feeling.value}
                />
              </div>
              {moodHelp && (
                <ul id="mood-help">
                  {styleBonus > 0 && (
                    <li>
                      {ru ? "Одежда" : "Outfit"} +{styleBonus}%
                    </li>
                  )}
                  {feeling.deficit.map((v) => {
                    const products = Object.values(foods)
                      .filter((f) =>
                        (f.vitamins as readonly string[]).includes(v),
                      )
                      .map((f) => (ru ? f.ru : f.en));
                    return (
                      <li key={v}>
                        {ru ? "Не хватает витамина" : "Low vitamin"}{" "}
                        {ru ? vitaminNames[v] : v}. {products.join(", ")}.
                      </li>
                    );
                  })}
                  {feeling.repeats && (
                    <li>
                      {ru
                        ? "Герою надоело одно и то же блюдо."
                        : "Your character is tired of eating the same dish."}
                    </li>
                  )}
                  <li>
                    {ru
                      ? `Для хорошего настроения достаточно сытости от ${comfort.satiety}% и энергии от ${comfort.energy}%.`
                      : `Aim for at least ${comfort.satiety}% satiety and ${comfort.energy}% energy.`}
                  </li>
                </ul>
              )}
            </>
          )}
          {sleeping ? (
            <p>{ru ? "Герой спит…" : "Sleeping…"}</p>
          ) : (
            (expanded || !complete) && (
              <Guide
                compact={!expanded}
                ru={ru}
                player={{ ...resident, life }}
                go={guide}
              />
            )
          )}
          {!expanded &&
            next &&
            (intro ||
              (!!startingTask.current && startingTask.current !== next[0])) &&
            !sleeping &&
            !panel &&
            !fridge && (
              <p key={next[0]} className="first-hint">
                {next[0] === "walk"
                  ? ru
                    ? "Нажми на пол, чтобы пройти"
                    : "Tap the floor to walk"
                  : (ru ? "↑ Задание · " : "↑ Task · ") + next[ru ? 1 : 2]}
              </p>
            )}
          {notice && <p role="status">{notice}</p>}
        </aside>
      )}
      {tools && (
        <>
          <div className="menu-away" onClick={() => openTools(false)} />
          <nav
            className="game-tools"
            aria-label={ru ? "Действия" : "Actions"}
            onClick={(e) => {
              if ((e.target as Element).closest("button")) openTools(false);
            }}
          >
            <button
              disabled={
                effectiveBusy ||
                !ready ||
                !!resident.shift ||
                resident.until > now
              }
              onClick={() => showExchange(true)}
            >
              <Icon name="exchange" />
              {ru ? "Биржа труда" : "Job board"}
            </button>
            <button
              disabled={
                effectiveBusy ||
                !ready ||
                !!resident.shift ||
                resident.until > now
              }
              onClick={() => showTeam(true)}
            >
              <Icon name="team" />
              {ru ? "Моя команда" : "My team"}
            </button>
            <button
              disabled={
                effectiveBusy ||
                !ready ||
                !!resident.shift ||
                resident.until > now
              }
              onClick={() => showCity(true)}
            >
              <Icon name="room" />
              {ru ? "Жизнь квартала" : "District life"}
            </button>
            <button
              disabled={
                effectiveBusy ||
                !ready ||
                !!resident.shift ||
                resident.until > now
              }
              onClick={() => showYard(true)}
            >
              <Icon name="cargo" />
              {ru ? "Грузовой двор" : "Freight yard"}
            </button>
            <button
              className="pack-open"
              disabled={effectiveBusy || !ready}
              onClick={() => setPanel("bag")}
            >
              <Icon name="bag" />
              {ru ? "Рюкзак" : "Backpack"}
            </button>
            <button
              disabled={
                effectiveBusy ||
                !ready ||
                !!resident.shift ||
                resident.until > now
              }
              onClick={() => {
                mailbox(true);
                act.current({
                  type: "estate",
                  action: "mail",
                  site: 0,
                  value: 0,
                });
              }}
            >
              <Icon name="room" />
              {ru ? "Мой адрес" : "My address"}
              {(resident.lease || resident.studioPaid) &&
              (resident.payment?.until ?? 0) <= now
                ? " •"
                : ""}
            </button>
            <button onClick={() => journey.current?.showModal()}>
              <span>✦</span>
              {ru ? "Свой путь" : "My journey"} · {stats.level}
            </button>
            <button
              className="perspective"
              onClick={() => {
                mode(!top);
                scene.current?.toggle();
              }}
            >
              <Icon name="eye" />
              {top ? t.inside : t.above}
            </button>
            <button
              className="edit"
              disabled={effectiveBusy}
              onClick={() => edit(true)}
            >
              <Icon name="room" />
              {lang === "ru" ? "Планировки" : "Layouts"}
            </button>
            <button
              className="edit furnish"
              disabled={effectiveBusy}
              onClick={() => {
                fail(false);
                decorate(true);
              }}
            >
              <Icon name="decor" />
              {lang === "ru" ? "Обстановка" : "Decor"}
            </button>
            <button
              className="settings"
              aria-label={t.settings}
              onClick={() => settings.current?.showModal()}
            >
              <Icon name="settings" />
              {t.settings}
            </button>
          </nav>
        </>
      )}
      {decorating && (
        <Decorator
          placing={placement?.kind}
          preview={(cmd) => {
            scene.current?.player(
              cmd
                ? {
                    ...resident,
                    decor: { ...resident.decor, [cmd.room]: cmd.finish },
                  }
                : resident,
            );
            scene.current?.preview(cmd?.room);
          }}
          key={plan}
          player={resident}
          lang={lang}
          busy={effectiveBusy}
          failed={failed}
          close={() => {
            saving.current = null;
            if (placement) {
              setPanel("bag");
              place(null);
            }
            decorate(false);
          }}
          save={(cmd) => {
            saving.current = cmd;
            fail(false);
            if (placement) {
              const [, x, z, turn] = cmd.finish.items.at(-1)!;
              act.current({
                type: "place",
                room: cmd.room,
                index: placement.index,
                x,
                z,
                turn,
              });
            } else act.current(cmd);
          }}
        />
      )}
      {exchange && (
        <Exchange
          serviceTab={exchange === "services"}
          housing={() => {
            showExchange(false);
            showCity("housing");
          }}
          p={resident}
          ru={ru}
          now={now}
          busy={effectiveBusy || !!status || !ready || resident.until > now}
          initial={savedJob}
          save={(selection) => {
            saveJob(selection);
            showExchange(false);
          }}
          close={() => {
            saveJob(undefined);
            showExchange(false);
          }}
          send={(cmd) => act.current(cmd)}
        />
      )}
      {yard && (
        <FreightPanel
          p={resident}
          ru={ru}
          now={now}
          busy={effectiveBusy || !!status}
          send={(c) => act.current(c)}
          close={() => showYard(false)}
        />
      )}
      {city && (
        <CityLife
          homes={city === "housing"}
          audit={() => act.current({ type: "balance" })}
          p={resident}
          ru={ru}
          now={now}
          busy={effectiveBusy || !!status}
          close={() => {
            if (city === "housing") showExchange("services");
            showCity(false);
          }}
          suggest={(road, room) =>
            act.current({ type: "recommend", road, room })
          }
          refresh={() => act.current({ type: "census" })}
        />
      )}
      {team && (
        <Team
          p={resident}
          now={now}
          ru={ru}
          busy={effectiveBusy || !!status}
          close={() => showTeam(false)}
          send={(cmd) => act.current(cmd)}
        />
      )}
      {mail && (
        <Address
          p={resident}
          ru={ru}
          busy={effectiveBusy || !!status}
          now={now}
          close={() => mailbox(false)}
          inspect={inspect}
          send={(cmd) => act.current(cmd)}
        />
      )}
      {editing && (
        <Editor
          lang={lang}
          now={now}
          player={resident}
          close={() => edit(false)}
          apply={(cmd) => act.current(cmd)}
        />
      )}
      {panel === "cooler" ? (
        <Fridge
          ru={ru}
          dailyCalories={caloriesPerDay(life)}
          nutrition={life.nutrition}
          calories={life.calories}
          limit={capacity(life)}
          busy={effectiveBusy}
          provisions={equipment.cooler}
          eat={(_, index) => interact.current({ type: "snack", index })}
          close={() => setPanel("bag")}
        />
      ) : (
        panel && (
          <Inventory
            ru={ru}
            player={resident}
            busy={effectiveBusy}
            place={(index, kind) => {
              setPanel(null);
              fail(false);
              place({ index, kind });
              decorate(true);
            }}
            openCooler={() => setPanel("cooler")}
            mirror={panel === "mirror"}
            send={(a) => interact.current(a)}
            close={() => setPanel(null)}
          />
        )
      )}
      {fridge && fridgeNearby && !sleeping && !status && (
        <Fridge
          provisions={equipment.cooler}
          stock={pantry(resident)}
          unpack={() => interact.current({ type: "unpack", key: fridge })}
          provision={(food) =>
            interact.current({ type: "provision", food, key: fridge })
          }
          ru={ru}
          dailyCalories={caloriesPerDay(life)}
          nutrition={life.nutrition}
          calories={life.calories}
          limit={capacity(life)}
          busy={effectiveBusy}
          close={() => {
            openFridge(null);
            if (resident.used?.[fridge])
              act.current({ type: "use", key: fridge });
          }}
          eat={(food: Food) =>
            interact.current({ type: "eat", key: fridge, food })
          }
        />
      )}
      {!status && !sleeping && !editing && !decorating && (
        <Landing
          inspect={inspect}
          ru={ru}
          p={resident}
          disabled={
            effectiveBusy || !ready || !!(resident.hall && resident.until > now)
          }
          now={now}
          neighbors={neighbors}
          send={(c) =>
            c.type === "exit" ? scene.current?.leave() : interact.current(c)
          }
        />
      )}
      <footer>
        {status ? (
          <span role="status">{t[status]}</span>
        ) : (
          <>
            {available.length > 0 && (
              <div className="near">
                {available.map((o) => {
                  const active =
                    resident.used?.[o.key] ?? (o.kind === "lamp" && light);
                  return (
                    <div className="object-actions" key={o.key}>
                      {o.kind === "chest" && (
                        <button
                          disabled={effectiveBusy}
                          className="action"
                          onClick={() => setPanel("mirror")}
                        >
                          {ru ? "Переодеться" : "Change outfit"}
                        </button>
                      )}
                      {o.kind === "bed" && (
                        <button
                          className="action life-action"
                          disabled={effectiveBusy}
                          onClick={() =>
                            interact.current({ type: "sleep", key: o.key })
                          }
                        >
                          {ru ? "Лечь спать" : "Sleep"}
                        </button>
                      )}
                      <button
                        className="action"
                        disabled={effectiveBusy}
                        aria-pressed={active}
                        onClick={() =>
                          interact.current({ type: "use", key: o.key })
                        }
                      >
                        {o.kind === "lamp" && <Icon name="lamp" />}
                        {o.kind === "fridge" && active
                          ? ru
                            ? "Продукты"
                            : "Food"
                          : actions[o.kind][
                              (lang === "ru" ? 1 : 3) + (active ? 1 : 0)
                            ]}
                      </button>
                      <TakeButton
                        player={resident}
                        object={o}
                        ru={ru}
                        busy={
                          effectiveBusy || !!panel || decorating || !!fridge
                        }
                        send={(a) => interact.current(a)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            <button
              aria-label={t.camera}
              title={t.camera}
              onClick={() => scene.current?.reset()}
            >
              <Icon name="reset" />
            </button>
          </>
        )}
      </footer>
      <dialog className="preferences" ref={settings} aria-label={t.settings}>
        <button
          className="close"
          aria-label={t.close}
          onClick={() => settings.current?.close()}
        >
          <Icon name="close" />
        </button>
        <small>First Light · 0.0.26</small>
        <h2>{t.settings}</h2>
        <label>
          {t.language}
          <select
            value={lang}
            onChange={(e) =>
              choose(language(e.target.value, navigator.language))
            }
          >
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          {t.graphics}
          <select
            value={high ? "high" : "low"}
            onChange={(e) => quality(e.target.value === "high")}
          >
            <option value="high">{t.high}</option>
            <option value="low">{t.low}</option>
          </select>
        </label>
        <p>{t.help}</p>
        {guest && (
          <button onClick={register}>
            {ru ? "Зарегистрироваться" : "Register"}
          </button>
        )}
        <button
          className="action"
          onClick={() => {
            location.hash = "menu";
            location.reload();
          }}
        >
          {ru ? "В главное меню" : "Main menu"}
        </button>
      </dialog>
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
root.render(
  <Lobby
    enter={(slot, scope, guest, intro) =>
      root.render(<App intro={intro} guest={guest} slot={slot} scope={scope} />)
    }
  />,
);
