import { gameTime, lifeAt } from "../shared/life.js";
import { actions, things } from "../shared/actions.js";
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

const paths = {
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
function App() {
  const [lang, choose] = useState(
    language(localStorage.lang, navigator.language),
  );
  const [high, quality] = useState(localStorage.quality !== "low");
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
  const [editing, edit] = useState(false),
    [plan, choosePlan] = useState(0);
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
  const [shirt, wear] = useState(0);
  const [top, mode] = useState(true);
  const clock = useRef({ server: Date.now(), local: performance.now() });
  const [now, setNow] = useState(Date.now);
  const { phase, hour, minute } = gameTime(now);
  const life = lifeAt(resident.life, now);
  const sleeping = life.sleepUntil > now;
  const ru = lang === "ru";
  const tutorial = !life.ate
    ? ru
      ? "Подойди к холодильнику и поешь."
      : "Walk to the fridge and eat."
    : !life.slept
      ? ru
        ? "Подойди к кровати и отдохни."
        : "Walk to the bed and rest."
      : "";
  const effectiveBusy = busy || sleeping;
  useEffect(() => {
    const timer = window.setInterval(
      () =>
        setNow(clock.current.server + performance.now() - clock.current.local),
      500,
    );
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => scene.current?.time(phase), [phase]);

  const label = (
    lang === "ru"
      ? ["Утро", "День", "Вечер", "Ночь"]
      : ["Morning", "Day", "Evening", "Night"]
  )[phase];
  const t = locales[lang];
  const [ready, arrived] = useState(false);
  const available = ready
    ? things(resident)
        .filter((o) => o.near)
        .sort((a, b) => a.distance - b.distance)
    : [];
  useEffect(() => {
    try {
      scene.current = view(canvas.current!, (i) => act.current(i), arrived);
    } catch (e) {
      console.error(e);
      change("error");
      return;
    }
    act.current = connect((state, b) => {
      lock(b);
      if (state?.serverNow && !b) {
        clock.current = { server: state.serverNow, local: performance.now() };
        setNow(state.serverNow);
      }
      if (!state) return change("lost");
      change(null);
      scene.current?.light(state.light);
      set(state.light);
      updateResident(
        state.player?.plan === undefined
          ? { x: 0, z: 0, shirt: state.player?.shirt ?? 0, until: 0, plan: 0 }
          : state.player,
      );
      if (!b && saving.current) {
        const { room, finish } = saving.current;
        const stored = state.player?.decor?.[room];
        if (
          stored?.paint === finish.paint &&
          stored.floor === finish.floor &&
          JSON.stringify(stored.items) === JSON.stringify(finish.items)
        )
          decorate(false);
        else fail(true);
        saving.current = null;
      }
      choosePlan(state.player?.plan ?? 0);
      wear(state.player?.shirt ?? 0);
      scene.current?.player(state.player ?? undefined);
    });
  }, []);
  useEffect(() => {
    localStorage.lang = lang;
    document.documentElement.lang = lang;
    document.title = t.title;
  }, [lang]);
  useEffect(() => {
    localStorage.quality = high ? "high" : "low";
    scene.current?.quality(high);
  }, [high]);
  return (
    <main className={sleeping ? "sleeping" : undefined}>
      <canvas ref={canvas} aria-label={t.place} />
      <header>
        <div className="mark" aria-label={label}>
          <span aria-hidden="true">{["◒", "☀", "◓", "☾"][phase]}</span>
          {String(hour).padStart(2, "0")}:{String(minute).padStart(2, "0")}
        </div>
        <div>
          <small>
            {t.place} №{plan + 1} · 0.0.5
          </small>
          <h1>{t.title}</h1>
        </div>
      </header>
      {!status && (
        <aside
          className="life"
          aria-label={ru ? "Состояние героя" : "Character status"}
        >
          {(
            [
              ["hunger", ru ? "Голод" : "Hunger"],
              ["energy", ru ? "Энергия" : "Energy"],
              ["health", ru ? "Здоровье" : "Health"],
            ] as const
          ).map(([key, title]) => (
            <label key={key}>
              {title} <b>{Math.round(life[key])}%</b>
              <meter min={0} max={100} value={life[key]} />
            </label>
          ))}
          {(sleeping || tutorial) && (
            <p>{sleeping ? (ru ? "Герой спит…" : "Sleeping…") : tutorial}</p>
          )}
        </aside>
      )}
      <button
        className="settings"
        aria-label={t.settings}
        onClick={() => settings.current?.showModal()}
      >
        <Icon name="settings" />
      </button>
      <button
        className="perspective"
        onClick={() => {
          mode(!top);
          scene.current?.toggle();
        }}
      >
        {top ? t.inside : t.above}
      </button>
      <button
        className="edit"
        disabled={effectiveBusy}
        onClick={() => edit(true)}
      >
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
        {lang === "ru" ? "Обстановка" : "Decor"}
      </button>
      {decorating && (
        <Decorator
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
            decorate(false);
          }}
          save={(cmd) => {
            saving.current = cmd;
            fail(false);
            act.current(cmd);
          }}
        />
      )}
      {editing && (
        <Editor
          lang={lang}
          initial={plan}
          close={() => edit(false)}
          apply={(plan, index) => {
            act.current({ type: "plan", plan, index });
            edit(false);
            if (top) {
              mode(false);
              scene.current?.toggle();
            }
          }}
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
                    <React.Fragment key={o.key}>
                      {(o.kind === "fridge" || o.kind === "bed") && (
                        <button
                          className="action life-action"
                          disabled={
                            effectiveBusy ||
                            (o.kind === "fridge" && life.hunger < 15)
                          }
                          onClick={() =>
                            act.current({
                              type: o.kind === "fridge" ? "eat" : "sleep",
                              key: o.key,
                            })
                          }
                        >
                          {o.kind === "fridge"
                            ? ru
                              ? "Поесть"
                              : "Eat"
                            : ru
                              ? "Лечь спать"
                              : "Sleep"}
                        </button>
                      )}
                      <button
                        className="action"
                        disabled={effectiveBusy}
                        aria-pressed={active}
                        onClick={() => act.current({ type: "use", key: o.key })}
                      >
                        {o.kind === "lamp" && <Icon name="lamp" />}
                        {
                          actions[o.kind][
                            (lang === "ru" ? 1 : 3) + (active ? 1 : 0)
                          ]
                        }
                      </button>
                    </React.Fragment>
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
      <dialog ref={settings} aria-label={t.settings}>
        <button
          className="close"
          aria-label={t.close}
          onClick={() => settings.current?.close()}
        >
          <Icon name="close" />
        </button>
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
        <label>
          {t.shirt}
          <select
            value={shirt}
            disabled={effectiveBusy}
            onChange={(e) =>
              act.current({ type: "shirt", shirt: Number(e.target.value) })
            }
          >
            {t.colors.split("|").map((c, i) => (
              <option key={i} value={i}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <p>{t.help}</p>
      </dialog>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
