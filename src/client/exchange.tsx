import React, { useEffect, useRef, useState } from "react";
import type { Intent, Player } from "../shared/layout.js";
import { standing } from "../shared/relief.js";
import { roleIds, roles, type Role } from "../shared/work.js";
import { market, onStreet, roadNumber, by } from "../shared/street.js";
import {
  quoteTrip,
  districtName,
  stop,
  parking,
  modes,
  type Mode,
} from "../shared/travel.js";
import { openings } from "../shared/exchange.js";
import { foods } from "../shared/food.js";
import { wallet } from "../shared/market.js";
import "./exchange.css";
import { Services } from "./services.js";
export type Selection = { road: number; job: Role | number; mode: Mode };
export function Exchange({
  housing,
  serviceTab,
  initial,
  save,
  p,
  ru,
  now,
  busy,
  send,
  close,
}: {
  housing: () => void;
  serviceTab: boolean;
  initial?: Selection;
  save: (selection: Selection) => void;
  p: Player;
  ru: boolean;
  now: number;
  busy: boolean;
  send: (cmd: Intent) => void;
  close: () => void;
}) {
  const t = (a: string, b: string) => (ru ? a : b),
    lang = ru ? "ru" : "en",
    from = roadNumber(p);
  const dialog = useRef<HTMLDialogElement>(null);
  const [road, go] = useState(initial?.road ?? from),
    [mode, ride] = useState<Mode>(initial?.mode ?? "bus"),
    [job, choose] = useState<Role | number>(initial?.job ?? "pack"),
    [approach, approaching] = useState<number>();
  const [repairs, tab] = useState(serviceTab || !!p.repair);
  const working = !!p.repair && !p.repair.clone;
  const refresh = () =>
    send(repairs ? { type: "services" } : { type: "exchange" });
  useEffect(() => {
    if (approach === undefined) {
      dialog.current?.showModal();
      refresh();
    }
  }, [approach, repairs, repairs ? p.repairReceipt?.id : undefined]);
  useEffect(() => {
    if (working) {
      approaching(undefined);
      tab(true);
    }
  }, [working]);
  useEffect(() => {
    if (p.shift) {
      close();
      return;
    }
    if (approach !== undefined && !busy && by(p, approach))
      approaching(undefined);
  }, [p, busy, approach]);
  if (approach !== undefined)
    return (
      <button className="cancel-job" onClick={close}>
        {t("Скрыть маршрут", "Hide route")} ×
      </button>
    );
  const q = p.exchange,
    area = q?.districts.find((d) => d.road === road),
    local = from === road;
  const via = local ? "walk" : mode,
    price = quoteTrip(from, road, via),
    at = now + price.seconds * 1000;
  const point = local
    ? market
    : mode === "bus"
      ? stop
      : mode === "car"
        ? parking
        : undefined;
  const need = point !== undefined && !by(p, point);
  const xp = p.career?.experience ?? 0;
  const labels = {
    walk: t("Пешком", "Walk"),
    bus: t("Автобус", "Bus"),
    car: t("Авто", "Car"),
  };
  const travelReason =
    via === "car" && p.car !== from
      ? p.car
        ? t("Авто в другом квартале", "Car parked elsewhere")
        : t("Сначала купите авто", "Buy a car first")
      : price.fare > wallet(p)
        ? t("Не хватает на дорогу", "Insufficient fare")
        : "";
  const options = area
    ? [
        ...roleIds.map((id) => {
          const role = roles[id],
            n = openings(area.bookings, id, at);
          return {
            id,
            title: role[lang],
            role,
            source: t("Лавка", "Market"),
            reason:
              id === "till" && standing(p.retailRecord, road).recovery
                ? t("Восстановите доверие лавки", "Regain market trust")
                : xp < role.required
                  ? t("Нужно смен", "Shifts needed") +
                    " · " +
                    (role.required - xp)
                  : area.fund < role.wage
                    ? t("Нет бюджета", "No funds")
                    : !n
                      ? t("Места заняты", "Full")
                      : "",
            n,
          };
        }),
        ...area.offers.map((o) => ({
          id: o.ticket,
          title: foods[o.meal][lang],
          role: roles.pack,
          source: t("Кухня игрока", "Player kitchen") + " №" + o.ticket,
          reason: "",
          n: 1,
        })),
      ]
    : [];
  const chosen = options.find((o) => o.id === job),
    outside = onStreet(p);
  const errors = {
    trust: t("Восстановите доверие лавки", "Regain market trust"),
    fund: t("У лавки закончились средства", "Market budget depleted"),
    skill: t("Недостаточно опыта", "Not enough experience"),
    busy: t("Место уже занято", "Position taken"),
    changed: t("Заказ уже недоступен", "Offer unavailable"),
    route: t(
      "Проверьте место отправления и баланс",
      "Check departure point and funds",
    ),
  };
  return (
    <dialog
      className="hiring"
      ref={dialog}
      onCancel={(e) => {
        if (working) e.preventDefault();
      }}
      onClose={close}
      aria-label={t("Биржа труда", "Job board")}
    >
      <div className="hiring-head">
        <div>
          <small>
            {t("ПЕРВЫЙ ГОРОД", "FIRST CITY")} · {wallet(p)} 🪙
          </small>
          <h2>{t("Биржа труда", "Job board")}</h2>
        </div>
        <button
          disabled={busy}
          aria-label={t("Обновить вакансии", "Refresh jobs")}
          onClick={refresh}
        >
          ↻
        </button>
        <button
          disabled={working}
          aria-label={t("Закрыть биржу", "Close jobs")}
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
      </div>
      <div className="job-tabs">
        <button
          disabled={working || busy}
          aria-pressed={!repairs}
          onClick={() => tab(false)}
        >
          {t("Смены", "Shifts")}
        </button>
        <button
          disabled={busy}
          aria-pressed={repairs}
          onClick={() => tab(true)}
        >
          {t("Городские службы", "City services")}
        </button>
      </div>
      {repairs ? (
        <Services {...{ p, ru, now, busy, send, housing }} />
      ) : (
        <>
          <div className="hiring-scroll">
            <div className="districts">
              {q?.districts.map((d) => (
                <button
                  key={d.road}
                  aria-pressed={d.road === road}
                  onClick={() => {
                    go(d.road);
                    choose("pack");
                  }}
                >
                  <small>
                    {d.road === from ? t("Здесь", "Here") : "№" + d.road}
                  </small>
                  {districtName(d.road, ru)}
                </button>
              ))}
            </div>
            {!local && (
              <div className="job-rides">
                {modes.map((m) => {
                  const cost = quoteTrip(from, road, m);
                  return (
                    <button
                      key={m}
                      aria-pressed={mode === m}
                      onClick={() => ride(m)}
                    >
                      {labels[m]}
                      <small>
                        {cost.seconds}
                        {t(" с", " s")} · {cost.fare} ●
                      </small>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="job-note">
              <b>
                {t("Смены", "Shifts")} · {xp}
              </b>
              <span>
                {t("Кухни игроков", "Player kitchens")} ·{" "}
                {area?.offers.length ?? 0}
              </span>
            </div>
            {q?.error && (
              <p role="alert">
                {errors[q.error]}. {t("Проезд не списан.", "No fare charged.")}
              </p>
            )}
            {area && !chosen && !q?.error && (
              <p role="alert">
                {t(
                  "Эту вакансию уже закрыли. Выберите другую.",
                  "Listing closed. Choose another job.",
                )}
              </p>
            )}
            {!area && <p>{t("Ищем вакансии…", "Finding openings…")}</p>}
            {options.map((o) => (
              <button
                key={o.id}
                className="job-offer"
                aria-pressed={o.id === job}
                onClick={() => choose(o.id)}
              >
                <svg viewBox="0 0 40 40" aria-hidden="true">
                  <rect
                    width="40"
                    height="40"
                    rx="12"
                    fill={typeof o.id === "number" ? "#d1e7ce" : "#f7dfaf"}
                  />
                  {o.id === "pack" ? (
                    <>
                      <path
                        d="M7 13L20 7L33 13V27L20 34L7 27Z"
                        fill="#b7683e"
                      />
                      <path d="M7 13L20 19L33 13L20 7Z" fill="#edac5b" />
                      <path
                        d="M20 19V34M13 10L26 16V22"
                        stroke="#ffe7b3"
                        strokeWidth="3"
                        fill="none"
                      />
                    </>
                  ) : o.id === "till" ? (
                    <>
                      <rect
                        x="8"
                        y="17"
                        width="24"
                        height="14"
                        rx="3"
                        fill="#1c655c"
                      />
                      <path
                        d="M12 19V11H27V19ZM12 26H28"
                        stroke="#b77b35"
                        strokeWidth="3"
                        fill="#fff"
                      />
                    </>
                  ) : (
                    <>
                      <path d="M6 21H34Q20 43 6 21" fill="#b9573a" />
                      <path
                        d="M13 18Q8 14 13 9M21 18Q16 14 21 9M29 18Q24 14 29 9"
                        stroke="#388172"
                        strokeWidth="2"
                        fill="none"
                      />
                    </>
                  )}
                </svg>
                <span>
                  <small>{o.source}</small>
                  <strong>{o.title}</strong>
                  <small>{o.reason || t("Мест", "Open") + " · " + o.n}</small>
                </span>
                <b>
                  +{o.role.wage} ●
                  <small>
                    {o.role.seconds}
                    {t(" с", " s")}
                  </small>
                </b>
              </button>
            ))}
            <p>
              {t(
                "Место закрепляется при подтверждении. Проезд указан в одну сторону.",
                "Confirm to reserve. Fare is one way.",
              )}
            </p>
          </div>
          {chosen && (
            <div className="job-summary">
              <div>
                <span>
                  {t("С дорогой", "Total time")} ·{" "}
                  {chosen.role.seconds + price.seconds}
                  {t(" с", " s")}
                </span>
                <strong>
                  {t("На руки", "Net")} +{chosen.role.wage - price.fare} 🪙
                </strong>
              </div>
              {!outside && (
                <p>
                  {t(
                    "Выйдите на улицу, и биржа откроется снова. Место пока свободно для других.",
                    "Head outside to reopen this listing. Saving does not reserve it.",
                  )}
                </p>
              )}
              <button
                disabled={busy || !!chosen.reason || !!travelReason}
                onClick={() => {
                  if (!outside) {
                    save({ road, mode, job });
                    return;
                  }
                  if (need && point !== undefined) {
                    approaching(point);
                    send({ type: "walk", x: point, z: -4 });
                    return;
                  }
                  send({ type: "commute", mode: via, job, road });
                }}
              >
                {chosen.reason ||
                  travelReason ||
                  (!outside
                    ? t("Запомнить вакансию", "Save job")
                    : need
                      ? local
                        ? t("К лавке →", "To market →")
                        : mode === "bus"
                          ? t("К остановке →", "To stop →")
                          : t("На парковку →", "To parking →")
                      : local
                        ? t("Начать смену", "Start shift")
                        : t("На смену", "Take shift") +
                          " · −" +
                          price.fare +
                          " ●")}
              </button>
            </div>
          )}
        </>
      )}{" "}
    </dialog>
  );
}
