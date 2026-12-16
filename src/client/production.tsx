import React from "react";
import { plants } from "../shared/delivery.js";
import { recipes } from "../shared/production.js";
import { types, cargo, type Freight, type Goods } from "../shared/freight.js";
import type { Player } from "../shared/layout.js";
import { foods } from "../shared/food.js";
import { prices } from "../shared/market.js";
import { districtName } from "../shared/travel.js";
import { Dish } from "./dish.js";
import "./production.css";

export function Factory({ running }: { running: boolean }) {
  return (
    <svg
      className="quay works"
      viewBox="0 0 360 83"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-running={running}
    >
      <path fill="#f8d7a4" d="M0 0h360v83H0Z" />
      {[0, 80, 160, 240, 320].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect x="5" y="7" width="69" height="50" fill="#96bfc0" rx="5" />
          <path d="M6 38l16-13 26 16 13-9 12 5v20H6" fill="#668978" />
          <path stroke="#fceaca" strokeWidth="4" d="M40 6v50M5 23h70" />
        </g>
      ))}
      <path fill="#995c40" d="M0 54h360v29H0Z" />
      <rect x="23" y="57" width="316" height="18" fill="#234e50" rx="9" />
      {Array.from({ length: 20 }, (_, i) => (
        <circle key={i} cx={35 + i * 15.4} cy="66" r="5" fill="#7baba1" />
      ))}
      <g className="crates">
        {[35, 93, 151, 209, 267].map((x) => (
          <g key={x}>
            <rect x={x} y="35" width="35" height="23" rx="2" fill="#e6a454" />
            <path
              stroke="#945437"
              strokeWidth="2"
              d={`M${x + 3} 39h29m-29 15h29m-29-15 29 15`}
            />
            <rect x={x + 14} y="35" width="7" height="23" fill="#ffe49b" />
          </g>
        ))}
      </g>
      <path fill="#174e4b" d="M129 59V16H232V59H215V37h-69v22Z" />
      <rect x="123" y="8" width="115" height="30" fill="#26746b" rx="7" />
      <path stroke="#ffdc9b" strokeWidth="4" d="M139 19h44m-44 8h33" />
      <circle cx="217" cy="23" r="7" fill={running ? "#a9ef8b" : "#ffba52"} />
    </svg>
  );
}

export function Production({
  p,
  ru,
  now,
  busy,
  send,
  goods,
  select,
  order,
  routes,
  storage,
}: {
  p: Player;
  ru: boolean;
  now: number;
  busy: boolean;
  send: (c: Freight) => void;
  goods: Goods;
  select: (g: Goods) => void;
  order: () => void;
  routes: () => void;
  storage: () => void;
}) {
  const t = (a: string, b: string) => (ru ? a : b),
    l = ru ? 0 : 1,
    d = p.depot,
    run = p.production,
    m = p.member,
    last = p.productionReceipt;
  const g = run?.goods ?? goods,
    x = d?.plants?.find((item) => item.goods === g),
    spec = recipes[g];
  if (!x) return null;
  const name = foods[spec.food][ru ? "ru" : "en"],
    canSend =
      !p.repair?.clone &&
      m?.trainedAt &&
      m.trainedAt <= now &&
      !m.duty &&
      !m.auto;
  const seconds = (end: number) =>
    Math.max(0, Math.ceil((end - now) / 1000)) + t(" с", " s");
  const local = d?.loads.find((load) => load.goods === g);
  return (
    <>
      <div className="plant-select">
        {types.map((id) => (
          <button
            key={id}
            disabled={!!run}
            onClick={() => select(id)}
            aria-pressed={id === g}
          >
            <Dish id={recipes[id].food} />
            {foods[recipes[id].food][ru ? "ru" : "en"]}
          </button>
        ))}
      </div>
      {last && !run && last.goods === g && (
        <strong role="status">
          {t("Выпущено", "Produced")} × {last.qty} · +{last.wage} 🪙 · №
          {last.id}
        </strong>
      )}
      <article className="plant">
        <small>
          {districtName(x.road, ru)} · {x.road}　{spec.machine[l]}
        </small>
        <h3>{plants[g][l]}</h3>
        <div className="invoice">
          <div>
            {cargo[g].name[l]}
            <b>
              {x.raw} {t("ящ.", "cr.")}
            </b>
          </div>
          <div>
            {t("В лавке", "Shop")} · {x.price ?? prices[spec.food]} 🪙
            <b>× {x.stock}</b>
          </div>
        </div>
        <p>
          {t("1 ящик", "1 crate")} → {name} × {spec.qty}
        </p>
        {run ? (
          <>
            <progress
              max={run.end - run.start}
              value={Math.max(0, now - run.start)}
            />
            <b>
              {run.clone ? m?.name : t("Ваша смена", "Your shift")} ·{" "}
              {seconds(run.end)} · +{run.wage} 🪙
            </b>
            <small>
              {t(
                "Готовая партия поступит в местную лавку. Зарплата придёт автоматически.",
                "The local shop receives the batch. Wages are paid automatically.",
              )}
            </small>
          </>
        ) : x.end ? (
          <button
            className="book"
            disabled={busy}
            onClick={() => send({ type: "freight", action: "view" })}
          >
            {t("Станок занят", "Machine busy")} · {seconds(x.end)} ↻
          </button>
        ) : x.raw > 0 ? (
          <>
            <b>
              {spec.seconds}
              {t(" с", " s")} · +{spec.wage} 🪙
            </b>
            {x.fund < spec.wage ? (
              <p>
                {t(
                  "В кассе лавки не хватает денег на зарплату.",
                  "Shop payroll is too low.",
                )}
              </p>
            ) : p.haul ? (
              <p>
                {t("Завершите рейс команды.", "Finish the delivery first.")}
              </p>
            ) : (
              <div className="haulers">
                <button
                  disabled={busy}
                  onClick={() =>
                    send({
                      type: "freight",
                      action: "produce",
                      goods: g,
                      clone: false,
                    })
                  }
                >
                  {t("Начать смену", "Start shift")}
                </button>
                {canSend ? (
                  <button
                    disabled={busy}
                    onClick={() =>
                      send({
                        type: "freight",
                        action: "produce",
                        goods: g,
                        clone: true,
                      })
                    }
                  >
                    {t("Поручить клону", "Send clone")}
                  </button>
                ) : null}
              </div>
            )}
          </>
        ) : null}
      </article>
      {x.request && !run && (
        <div className="request20">
          <b>
            {t("Заявка", "Request")} №{x.request} · {cargo[g].name[l]} × 1
          </b>
          <small>
            {x.inbound
              ? t(
                  "Партия у кооператива. Проверьте рейсы или дождитесь курьера.",
                  "The co-op has a shipment. Check routes or wait for delivery.",
                )
              : local
                ? t(
                    "Ваша партия уже заказана. Продайте её кооперативу после прибытия.",
                    "Your order is booked. Sell it to the co-op on arrival.",
                  )
                : x.pending
                  ? t(
                      "В кварталах уже есть заказы на это сырьё. Можно привезти ещё.",
                      "Imports already booked. You may supply more.",
                    )
                  : t(
                      "Цех ждёт сырьё. Закажите ящик, продайте кооперативу и доставьте в цех.",
                      "Import a crate, sell it to the co-op and deliver it.",
                    )}
          </small>
          <button
            className="routes-link"
            disabled={busy}
            onClick={x.inbound ? routes : local ? storage : order}
          >
            {x.inbound
              ? t("К рейсам", "View routes")
              : local
                ? t("К партии", "My shipment")
                : t("К импорту", "Import")}{" "}
            →
          </button>
        </div>
      )}
    </>
  );
}
