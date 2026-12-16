import { KitchenPanel } from "./kitchen.js";
import { Transit } from "./transit.js";
import { districtName } from "../shared/travel.js";
import { Jobs, OnDuty } from "./work.js";
import {
  plotX,
  by,
  market,
  workshop,
  onStreet,
  gate,
  today,
  roadNumber,
} from "../shared/street.js";
import {
  outsideResident,
  crowd as residents,
  activities,
} from "../shared/residents.js";
import { gear, coolerLimit } from "../shared/gear.js";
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
import { Shop } from "./shop.js";
import { wallet } from "../shared/market.js";
export function Landing({
  inspect,
  p,
  ru,
  disabled,
  send,
  now,
  neighbors,
}: {
  inspect: (id: number) => void;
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
  const streetButton = (
    <button
      className="outside"
      disabled={disabled}
      onClick={() =>
        near(p, 0, -1)
          ? send({ type: "outside" })
          : send({ type: "walk", x: 0, z: -1 })
      }
    >
      {near(p, 0, -1)
        ? t("На улицу →", "To street →")
        : t("К выходу", "To exit")}
    </button>
  );
  if (onStreet(p)) {
    if (p.shift && p.shift.started <= now)
      return <OnDuty {...{ p, now, ru, disabled, send }} />;
    const atShop = by(p, market),
      atWork = by(p, workshop),
      atGate = !p.visiting && by(p, gate(p));
    const walk = (x: number) => send({ type: "walk", x, z: -4 });
    const wave = neighbors.find((n) => now - n.wave < 3000);
    const locals = residents(roadNumber(p), now);
    const reply = locals.find(
      (n) =>
        n.id === p.reply &&
        now - (p.wave ?? 0) >= 440 &&
        now - (p.wave ?? 0) < 3000,
    );
    const full = gear(p).cooler.length >= coolerLimit;
    return (
      <section className="landing street">
        <Transit {...{ p, send, now, ru, disabled }} />
        {(!p.trip || p.trip.end <= now) && (
          <>
            <div className="landing-info">
              <b>
                {districtName(roadNumber(p), ru)} · {roadNumber(p)}
                {" · "}
                {t("Игроки ", "Players ")}
                {neighbors.length} · {wallet(p)} 🪙
              </b>
              <span>
                {p.parcel
                  ? t("Посылка → Лавка", "Parcel → Market")
                  : t("Доставлено · ", "Delivered · ") + (p.deliveries ?? 0)}
              </span>
              <details className="locals">
                <summary>
                  {t("Соседи", "Residents")} ·{" "}
                  {locals.filter((n) => outsideResident(n)).length}{" "}
                  {t("на улице", "outside")}
                </summary>
                <div>
                  <small>
                    {t(
                      "Выберите соседа, чтобы подойти",
                      "Choose a resident to walk over",
                    )}
                  </small>
                  {locals.map((n) => {
                    const distance = Math.round(
                      Math.hypot(n.x - p.x, n.z - p.z),
                    );
                    const off = !outsideResident(n);
                    return (
                      <button
                        key={n.id}
                        disabled={disabled || off || distance < 2}
                        onClick={(e) => {
                          e.currentTarget
                            .closest("details")
                            ?.removeAttribute("open");
                          send({
                            type: "walk",
                            x: n.x + (n.x > p.x ? -1 : 1),
                            z: n.z,
                          });
                        }}
                      >
                        <b>
                          {n.name[ru ? 0 : 1]}{" "}
                          <em>{off ? "" : distance + t(" м", " m")}</em>
                        </b>
                        <span>{activities[n.activity][ru ? 0 : 1]}</span>
                        <small>
                          {districtName(n.home, ru)} · {n.home} / №
                          {100 + n.room}
                        </small>
                        <small>
                          {t("Сытость ", "Food ")}
                          {n.food}% · {t("Энергия ", "Energy ")}
                          {n.energy}%
                        </small>
                      </button>
                    );
                  })}
                </div>
              </details>
              {reply && (
                <strong>
                  {reply.name[ru ? 0 : 1]}
                  {t(" машет в ответ!", " waves back!")}
                </strong>
              )}
              {wave && (
                <strong>
                  {wave.name}
                  {t(" машет рукой", " waves")}
                </strong>
              )}
            </div>
            <div className="hall-panel">
              {atShop && (
                <div className="hall-row">
                  <Jobs {...{ p, now, ru, disabled, send }} />
                  <KitchenPanel {...{ p, now, ru, disabled, send }} />
                </div>
              )}
              {atShop && p.parcel && (
                <button
                  className="home"
                  disabled={disabled}
                  onClick={() => send({ type: "deliver" })}
                >
                  {t("Передать посылку", "Deliver parcel")}
                </button>
              )}
              {atShop && !p.parcel && (
                <button
                  className="home"
                  disabled={disabled || p.tasted === today(now) || full}
                  onClick={() => send({ type: "sample" })}
                >
                  {p.tasted === today(now)
                    ? t("Проба сегодня получена ✓", "Sample collected ✓")
                    : full
                      ? t("Мини-холодильник полон", "Cooler full")
                      : t(
                          "Ягоды дня · взять пробу",
                          "Daily berries · take sample",
                        )}
                </button>
              )}
              {atWork && (
                <button
                  className="home"
                  disabled={disabled}
                  onClick={() =>
                    p.parcel ? walk(market) : send({ type: "collect" })
                  }
                >
                  {p.parcel
                    ? t("Отнести в лавку →", "Go to market →")
                    : t("Взять посылку для лавки", "Collect market parcel")}
                </button>
              )}
              <div className="hall-row">
                {atShop ? (
                  <Shop {...{ p, send, disabled, ru, now }} />
                ) : (
                  <button disabled={disabled} onClick={() => walk(market)}>
                    {t("Лавка", "Market")}
                  </button>
                )}
                <button
                  disabled={disabled || atWork}
                  onClick={() => walk(workshop)}
                >
                  {t("Мастерская", "Workshop")}
                </button>
                <button
                  className={atGate ? "home" : ""}
                  disabled={disabled}
                  onClick={() =>
                    p.visiting
                      ? p.trip
                        ? document
                            .querySelector<HTMLButtonElement>(".open-map")
                            ?.click()
                        : send({ type: "visit", site: 0 })
                      : atGate
                        ? send({ type: "inside" })
                        : walk(gate(p))
                  }
                >
                  {atGate
                    ? solo
                      ? t("В сад", "Garden")
                      : t("В подъезд", "Lobby")
                    : t("К дому", "Home")}
                </button>
              </div>
              <div className="hall-row">
                <button
                  className="hello"
                  disabled={disabled || now - (p.wave ?? 0) < 3000}
                  onClick={() => send({ type: "wave" })}
                >
                  {now - (p.wave ?? 0) < 3000
                    ? t("Привет!", "Hello!")
                    : t("Помахать", "Wave")}
                </button>
                {p.street
                  ?.filter(
                    (l) =>
                      !l.building &&
                      (!detached(l.plan) || p.owned?.includes(l.id)),
                  )
                  .map((l) => (
                    <button
                      className="hello"
                      key={l.id}
                      disabled={disabled}
                      onClick={() =>
                        by(p, plotX(l.id)) ? inspect(l.id) : walk(plotX(l.id))
                      }
                    >
                      {by(p, plotX(l.id))
                        ? t("Осмотреть №", "Inspect #")
                        : t("К дому №", "To house #")}
                      {l.id}
                    </button>
                  ))}
                {!!p.owned?.length && (
                  <select
                    value=""
                    aria-label={t("Мои участки", "My lots")}
                    disabled={disabled}
                    onChange={(e) =>
                      send({ type: "visit", site: Number(e.target.value) })
                    }
                  >
                    <option disabled value="">
                      {t("Участки", "Lots")}
                    </option>
                    {p.owned.map((id) => (
                      <option key={id} value={id}>
                        {t("К участку №", "Visit plot #")}
                        {id}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  className="hello"
                  disabled={disabled}
                  onClick={() => send({ type: "survey" })}
                >
                  {t("Обновить дома", "Refresh lots")}
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    );
  }
  if (solo)
    return (
      <section className="landing">
        <div className="landing-info">
          {t("Сад", "Garden")} · {project(p.plan!).house[ru ? "ru" : "en"]}
        </div>
        <div className="hall-panel">
          {streetButton}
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
        {level === 1 && streetButton}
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
