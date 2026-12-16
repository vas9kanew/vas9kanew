import { detached, project } from "../shared/houses.js";
import React from "react";
import {
  rideMs,
  ahead,
  residence,
  doorPositions,
  numberOf,
  near,
  available,
  type Neighbor,
} from "../shared/building.js";
import type { Player, Intent } from "../shared/layout.js";
import "./landing.css";
export function Landing({
  p,
  ru,
  disabled,
  send,
  now,
  neighbors,
}: {
  p: Player;
  ru: boolean;
  disabled: boolean;
  send: (c: Intent) => void;
  now: number;
  neighbors: Neighbor[];
}) {
  const t = (a: string, b: string) => (ru ? a : b);
  const home = p.unit && residence(p),
    solo = detached(p.plan),
    doors = doorPositions(p.plan);
  if (!p.hall || !home) {
    return (
      <>
        {solo && p.lease?.floors === 2 && (
          <button
            className="exit-flat stairs"
            disabled={disabled}
            onClick={() =>
              send({
                type: "estate",
                action: "stairs",
                site: p.lease!.site,
                value: 0,
              })
            }
          >
            {p.upstairs
              ? t("↓ Первый этаж", "↓ Downstairs")
              : t("↑ Второй этаж", "↑ Upstairs")}
          </button>
        )}
        {!p.upstairs && (
          <button
            className="exit-flat"
            disabled={disabled}
            onClick={() => send({ type: "exit" })}
          >
            {solo ? t("В сад →", "Garden →") : t("В подъезд →", "Exit →")}
          </button>
        )}
      </>
    );
  }
  if (solo)
    return (
      <section className="landing">
        <div className="landing-info">
          {t("Сад", "Garden")} · {project(p.plan!).house[ru ? "ru" : "en"]}
        </div>
        <div className="hall-panel">
          <button
            className="home"
            disabled={disabled}
            onClick={() =>
              send(
                near(p, 0)
                  ? { type: "enter", door: 0 }
                  : { type: "walk", x: 0, z: -1 },
              )
            }
          >
            {near(p, 0)
              ? t("Войти домой", "Enter home")
              : t("К крыльцу", "To porch")}
          </button>
        </div>
      </section>
    );
  const level = p.hall.floor;
  if (!p.path && p.until > now)
    return (
      <section className="landing">
        <div className="hall-panel riding" role="status">
          <b>{t("В пути…", "In transit…")}</b>
          <span>
            {t("Лифт на этаж", "Lift to floor")} {level}
          </span>
          <progress max={rideMs} value={rideMs - (p.until - now)} />
        </div>
      </section>
    );
  const walk = (x: number) => send({ type: "walk", x, z: -1 });
  const at = doors.findIndex((x) => near(p, x));
  const elevator = near(p, 0);
  const mine = home.floor === level && at === home.door;
  const wave = neighbors.find((n) => now - n.wave < 3000);
  return (
    <section className="landing">
      <div className="landing-info">
        <b>
          {t("Дом", "Block")} {home.block}{" "}
          {p.lease && t("· Подъезд ", "· Entry ") + p.lease.section} ·{" "}
          {t("Этаж", "Floor")} {level}
        </b>
        <span>
          {t("Моя квартира", "My home")} №{numberOf(home.floor, home.door)} ·{" "}
          {t("Рядом", "Nearby")} {neighbors.length}
        </span>
        {wave && (
          <strong>
            {wave.name} {t("передаёт привет!", "says hello!")}
          </strong>
        )}
      </div>
      <div className="hall-panel">
        <div className="hall-doors">
          {doors.map((x, i) => (
            <button
              key={x}
              disabled={disabled}
              data-home={home.floor === level && i === home.door}
              aria-pressed={at === i}
              onClick={() => walk(x)}
            >
              {numberOf(level, i)}
            </button>
          ))}
        </div>
        {elevator ? (
          <div className="levels">
            <b>{t("Лифт", "Lift")}</b>
            {available(p).map((f) => (
              <button
                key={f}
                aria-pressed={f === level}
                disabled={disabled || f === level}
                data-destination={f === ahead(p)}
                onClick={() => send({ type: "selectFloor", floor: f })}
              >
                {f}
                {f === home.floor ? " •" : ""}
              </button>
            ))}
          </div>
        ) : (
          <div className="hall-row">
            <button disabled={disabled} onClick={() => walk(0)}>
              {t("К лифту", "To lift")}
            </button>
            {mine ? (
              <button
                className="home"
                disabled={disabled}
                onClick={() => send({ type: "enter", door: home.door })}
              >
                {t("Войти домой", "Enter home")}
              </button>
            ) : at >= 0 ? (
              <span>{t("Закрыто", "Locked")}</span>
            ) : null}
          </div>
        )}
        {elevator ? (
          <button
            className="home"
            disabled={disabled}
            onClick={() => send({ type: "lift", floor: ahead(p)! })}
          >
            {!p.path && p.until > now
              ? t("В пути…", "In transit…")
              : t("Войти в лифт → ", "Take lift → ") + ahead(p)}
          </button>
        ) : (
          <button
            className="hello"
            disabled={disabled || now - (p.wave ?? 0) < 3000}
            onClick={() => send({ type: "wave" })}
          >
            {now - (p.wave ?? 0) < 3000
              ? t("Привет отправлен", "Sent!")
              : t("Поздороваться", "Say hello")}
          </button>
        )}
      </div>
    </section>
  );
}
