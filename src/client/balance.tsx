import React, { useState } from "react";
import {
  type Balance,
  type Staple,
  staples,
  simulate,
  trigger,
  capacity,
  interval,
  batch,
} from "../shared/balance/policy.js";
import { supply } from "../shared/market.js";
import { foods } from "../shared/food.js";
import { cargo } from "../shared/freight.js";
import { recipes } from "../shared/production.js";
import { districtName } from "../shared/travel.js";
import { roles } from "../shared/work.js";
import { residents } from "../shared/residents.js";
import { Dish } from "./dish.js";
import "./balance.css";

function History({ b, k, ru }: { b: Balance; k: Staple; ru: boolean }) {
  const points = b.history,
    top = Math.max(supply[k], ...points.map((s) => s.shelf[k]));
  const x = (i: number) => 6 + (288 * i) / Math.max(1, points.length - 1),
    y = (n: number) => 96 - (86 * n) / top;
  return (
    <section className="plan-card">
      <strong>{ru ? "Остатки по замерам" : "Stock at each review"}</strong>
      {!points.length ? (
        <p>
          {ru
            ? "Первый замер появится после проверки города. Обновите ↻"
            : "Refresh after the first city review."}
        </p>
      ) : (
        <>
          <div className="plan-line">
            <span>
              {ru ? "Норма" : "Target"} · {supply[k]}
            </span>
            <span>
              {ru ? "Порог" : "Trigger"} · {trigger(k)}
            </span>
          </div>
          <svg
            viewBox="0 0 300 106"
            className="plan-plot"
            role="img"
            aria-label={
              ru
                ? "Остатки лавки и городского резерва"
                : "Market and reserve history"
            }
          >
            <rect
              x="0"
              y={y(trigger(k))}
              width="300"
              height={96 - y(trigger(k))}
              fill="#f9dfcf"
              rx="4"
            />
            {[trigger(k), supply[k]].map((n) => (
              <path
                key={n}
                d={"M0 " + y(n) + "h300"}
                stroke="#b18c68"
                strokeDasharray="4 4"
              />
            ))}
            {(["shelf", "reserve"] as const).map((series, j) => {
              const color = ["#137163", "#b36316"][j];
              return (
                <g key={series}>
                  <polyline
                    fill="none"
                    strokeWidth="2.8"
                    stroke={color}
                    points={points
                      .map((s, i) => x(i) + "," + y(s[series][k]))
                      .join(" ")}
                  />
                  {points.map((s, i) => (
                    <circle
                      key={s.at}
                      cx={x(i)}
                      cy={y(s[series][k])}
                      r="3"
                      fill={color}
                    >
                      <title>{s[series][k]}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>
          <div className="plan-line">
            <b style={{ color: "#137163" }}>
              ● {ru ? "Лавка" : "Shop"} · {points.at(-1)!.shelf[k]}
            </b>
            <b style={{ color: "#a65410" }}>
              ● {ru ? "Резерв" : "Reserve"} · {points.at(-1)!.reserve[k]}
            </b>
          </div>
          <p>
            {ru ? "Замеров" : "Samples"} · {points.length} / 24 ·{" "}
            {ru ? "от старых к новым" : "oldest to latest"}
          </p>
        </>
      )}
    </section>
  );
}

export function Planner({
  b,
  ru,
  now,
}: {
  b: Balance;
  ru: boolean;
  now: number;
}) {
  const t = (a: string, e: string) => (ru ? a : e),
    l = ru ? "ru" : "en";
  const [tab, show] = useState(0),
    [k, choose] = useState<Staple>("oats"),
    [buyers, count] = useState(20),
    [qty, portions] = useState(1),
    [empty, clear] = useState(false);
  const area = b.areas.find((a) => a.road === b.road)!;
  const shelf = area.stock[k],
    request = empty ? shelf : buyers * qty,
    s = simulate(b, b.road, k, request, qty);
  const base = b.road - ((b.road - 1) % 3);
  const people = React.useMemo(
    () => [0, 1, 2].flatMap((i) => residents(base + i, b.at)),
    [base, b.at],
  );
  const busy = people.filter((p) =>
    ["craft", "sell", "patrol"].includes(p.activity),
  ).length;
  const rest = people.filter((p) =>
    ["rest", "stroll"].includes(p.activity),
  ).length;
  const wait = Math.ceil((b.due - now) / 1000);
  return (
    <div className="plan24">
      <div className="plan-switch">
        {[t("Спрос", "Demand"), t("Сырьё", "Inputs"), t("Город", "City")].map(
          (name, i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => show(i)}>
              {name}
            </button>
          ),
        )}
      </div>
      {tab === 0 ? (
        <>
          <div className="plan-goods">
            {staples.map((id) => (
              <button
                key={id}
                aria-label={foods[id][l]}
                aria-pressed={k === id}
                onClick={() => choose(id)}
              >
                <Dish id={id} />
                {foods[id][l]}
              </button>
            ))}
          </div>
          <div className="plan-inventory">
            <div>
              {t("В лавке", "In shop")}
              <b>{shelf}</b>
            </div>
            <div>
              {t("В резерве", "Reserve")}
              <b>{b.reserve[k]}</b>
            </div>
            <div>
              {t("Порог", "Trigger")}
              <b>≤ {trigger(k)}</b>
            </div>
          </div>
          <section className="plan-card">
            <div className="plan-line">
              <strong>{t("Что если?", "What if?")}</strong>
              <small>{t("Симуляция", "Simulation")}</small>
            </div>
            <label>
              {t("Покупателей", "Buyers")} <b>{buyers}</b>
              <input
                aria-label={t("Покупателей", "Buyers")}
                type="range"
                min="1"
                max="100"
                value={buyers}
                onChange={(e) => {
                  clear(false);
                  count(+e.target.value);
                }}
              />
            </label>
            <div className="plan-line">
              {t("Порций на человека", "Units per buyer")}
              <select
                aria-label={t("Порций на человека", "Units per buyer")}
                value={qty}
                onChange={(e) => {
                  clear(false);
                  portions(+e.target.value);
                }}
              >
                {Array.from({ length: 8 }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
            </div>
            <div className="plan-buttons">
              <button
                aria-pressed={!empty && buyers === 20 && qty === 1}
                onClick={() => {
                  clear(false);
                  count(20);
                  portions(1);
                }}
              >
                {t("20 человек", "20 buyers")}
              </button>
              <button aria-pressed={empty} onClick={() => clear(true)}>
                {t("Выкупить всё", "Buy it all")}
              </button>
            </div>
            <div className="plan-output" aria-live="polite">
              <div className="plan-line">
                {t("Спрос", "Demand")} · {request}
                <b>
                  {t("Купят", "Sold")} · {s.taken}
                </b>
              </div>
              {[
                [t("После спроса", "After demand"), s.left],
                [t("После проверки", "After review"), s.stock],
              ].map(([title, value]) => (
                <div key={title} className="plan-meter">
                  <span>{title}</span>
                  <i>
                    <em
                      style={{
                        width:
                          (+value / Math.max(shelf, supply[k], s.stock)) * 100 +
                          "%",
                      }}
                    />
                  </i>
                  <b>{value}</b>
                </div>
              ))}
              <p>
                {s.aid
                  ? t("Из резерва +", "Reserve +") +
                    s.aid +
                    t(". Останется в резерве ", ". Reserve left ") +
                    s.remaining
                  : s.left <= trigger(k)
                    ? t(
                        "На эту проверку запаса не хватило.",
                        "No reserve available for this shop.",
                      )
                    : s.stock < s.left
                      ? t(
                          "Город закупит одну порцию.",
                          "City will buy one unit.",
                        )
                      : t("Выдача не нужна.", "No release needed.")}
              </p>
              {s.pending > 0 && (
                <b className="plan-missing">
                  {t("Не хватит порций", "Unfilled units")} · {s.pending} →{" "}
                  {s.missing}
                </b>
              )}
            </div>
            <p>
              {t(
                "Модель считает порции при достаточном бюджете. После одной проверки покупатели могут вернуться за остатком. В игре ничего не списывается.",
                "Assumes sufficient budgets and a second visit after one review. No real purchases.",
              )}
            </p>
          </section>
          <History b={b} k={k} ru={ru} />
          <section className="plan-card">
            <strong>{t("Правила резерва", "Reserve rules")}</strong>
            <p>
              {t("Продано сегодня", "Sold today")} · {b.sales[k]} ·{" "}
              {area.price[k]} 🪙 {t("за порцию", "per unit")}
            </p>
            <p>
              {t("Каждые ", "Every ")}
              {interval / 1000}
              {t(
                " с при остатке до четверти нормы город распределяет до ",
                " s at or below a quarter of target, the city distributes up to ",
              )}
              {batch}
              {t(
                " порций. Сначала пустым лавкам. После выдачи 30 с действует лимит в одну порцию на героя.",
                " units, emptiest first. One unit per hero for 30 s after release.",
              )}
            </p>
            <p>
              {t(
                "При отсутствии кризиса город покупает по одной порции, если на полке хотя бы ",
                "Without shortages, the city buys one unit when stock reaches ",
              )}
              {supply[k]}
              {t(". Вместимость резерва · ", ". Reserve capacity · ")}
              {capacity(k)}
            </p>
          </section>
        </>
      ) : tab === 1 ? (
        <Inputs {...{ b, ru }} />
      ) : (
        <>
          <section className="plan-card">
            <strong>{t("Городской резерв", "City reserve")}</strong>
            <div className="plan-line">
              {t("Средства на закупки", "Available budget")}
              <b>{b.cash} 🪙</b>
            </div>
            <div className="plan-line">
              {t("Потрачено", "Spent")}
              <b>{b.spent} 🪙</b>
            </div>
            <div className="plan-line">
              {t("Выдано порций", "Units released")}
              <b>{b.released}</b>
            </div>
            <p>
              {t(
                "Источник — аренда городского дома. Закупки оплачиваются лавкам. При нехватке запаса выдача прекращается.",
                "Municipal rent pays shops for purchases. Relief stops when stocks run out.",
              )}
            </p>
          </section>
          <section className="plan-card">
            <strong>{t("Жители и работа", "People and jobs")}</strong>
            {[
              [t("Сейчас работают", "Working now"), busy],
              [t("Отдыхают или гуляют", "Resting or out"), rest],
              [t("Последняя смена без оплаты", "Last shift unpaid"), b.unpaid],
              [t("Смены в лавках", "Funded shop slots"), b.openings],
              [t("Ремонт без мастера", "Unclaimed repairs"), b.repairs],
              [t("Нужен курьер", "Unclaimed deliveries"), b.deliveries],
            ].map(([name, v]) => (
              <div className="plan-line" key={name}>
                {name}
                <b>{v}</b>
              </div>
            ))}
            <p>
              {t(
                "Расписание 24 горожан. Смены рассчитаны при найме упаковщиков первыми.",
                "Schedule of 24 residents. Shop capacity assumes packers hired first.",
              )}
            </p>
          </section>
          <section className="plan-card">
            <strong>{t("Деньги лавок", "Shop budgets")}</strong>
            {b.areas.map((a) => (
              <div className="plan-line" key={a.road}>
                <span>{districtName(a.road, ru)}</span>
                <b>{a.money} 🪙</b>
                {b.unpaidByRoad[a.road] || a.money < roles.pack.wage ? (
                  <small className="plan-warn">
                    {t("Без оплаты последней смены", "Last shift unpaid")} ·{" "}
                    {b.unpaidByRoad[a.road] ?? 0}
                    {a.money < roles.pack.wage
                      ? t(
                          ". Не хватает на полную ставку.",
                          ". Below a full wage.",
                        )
                      : ""}
                  </small>
                ) : null}
              </div>
            ))}
            <p>
              {t(
                "За сутки в этом квартале покупатели заплатили ",
                "Customers paid this district today ",
              )}
              {b.income} 🪙
            </p>
          </section>
          <section className="plan-card">
            <strong>{t("Операции резерва", "Reserve transfers")}</strong>
            {!b.moves.length && (
              <p>{t("Операций пока нет.", "No transfers yet.")}</p>
            )}
            {b.moves.map((m, i) => (
              <div className="plan-move" key={i}>
                <b>
                  {m.kind === "buy"
                    ? t("Закупка", "Bought")
                    : t("Выдача", "Released")}{" "}
                  · {foods[m.item][l]} × {m.qty}
                </b>
                <p>
                  {districtName(m.road, ru)} · {m.cost} 🪙 ·{" "}
                  {Math.max(0, Math.floor((b.at - m.at) / 1000))}
                  {t(" с до замера", " s before snapshot")}
                </p>
              </div>
            ))}
          </section>
        </>
      )}
      <small>
        {wait > 0
          ? t("Проверка через ", "Review in ") + wait + t(" с", " s")
          : t("Обновите данные ↻", "Refresh report ↻")}
      </small>
    </div>
  );
}
function Inputs({ b, ru }: { b: Balance; ru: boolean }) {
  const [i, pick] = useState(0),
    [added, add] = useState(0),
    [removed, take] = useState(0);
  const t = (a: string, e: string) => (ru ? a : e),
    r = b.raw[i],
    recipe = recipes[r.goods],
    food = foods[recipe.food],
    total = r.qty + added,
    lost = Math.min(removed, total);
  return (
    <>
      <section className="plan-card">
        <strong>{t("Цепочки поставок", "Supply chains")}</strong>
        <p>
          {t(
            "Склад → цех → лавка. Выберите сырьё для проверки.",
            "Warehouse → factory → shop. Select an input.",
          )}
        </p>
        {b.raw.map((x, j) => (
          <button
            key={x.goods}
            className="plan-raw"
            aria-pressed={j === i}
            onClick={() => {
              pick(j);
              add(0);
              take(0);
            }}
          >
            <span>
              {cargo[x.goods].name[ru ? 0 : 1]} · {x.qty}
            </span>
            →{" "}
            <b>
              {foods[recipes[x.goods].food][ru ? "ru" : "en"]} · {x.output}
            </b>
          </button>
        ))}
      </section>
      <section className="plan-card">
        <strong>{t("Если убрать сырьё", "Remove inventory")}</strong>
        <p>
          {t(
            "Только расчёт. Готовая продукция и начатая партия сохраняются.",
            "Simulation only. Finished goods and active batches stay intact.",
          )}
        </p>
        <div className="plan-line">
          {t("Пробный ввоз", "Trial import")}
          <select
            aria-label={t("Пробный ввоз", "Trial import")}
            value={added}
            onChange={(e) => {
              add(+e.target.value);
              take(0);
            }}
          >
            {[0, 1, 2, 3, 4, 5, 6].map((v) => (
              <option key={v} value={v}>
                +{v}
              </option>
            ))}
          </select>
        </div>
        <label>
          {t("Убрать со склада", "Remove from stock")}{" "}
          <b>
            {lost} / {total}
          </b>
          <input
            type="range"
            min="0"
            max={total || 1}
            disabled={!total}
            value={lost}
            onChange={(e) => take(+e.target.value)}
          />
        </label>
        <button
          className="plan-clear"
          disabled={!total}
          onClick={() => take(total)}
        >
          {t("Убрать всё", "Remove all")}
        </button>
        <div className="plan-line">
          {t("Ожидают доставки", "Awaiting delivery")}
          <b>{r.inbound}</b>
        </div>
        <div className="plan-line">
          {t("В производстве", "In production")}
          <b>{r.running ? recipe.qty : 0}</b>
        </div>
        <div className="plan-line">
          {t("Возможный выпуск", "Potential output")}
          <b>
            {total * recipe.qty} → {(total - lost) * recipe.qty}
          </b>
        </div>
        <p>
          {food[ru ? "ru" : "en"]} ·{" "}
          {t("из одной единицы получится ", "units per input ")}
          {recipe.qty}
        </p>
        <b className="plan-missing">
          {total > lost
            ? t("Сырья хватит на запуск.", "Ready for another batch.")
            : r.inbound
              ? t("Нужна доставка со склада.", "Waiting for delivery.")
              : t(
                  "Запуск остановится. Нужен ввоз сырья и курьер.",
                  "Production stops. Import inputs and hire a courier.",
                )}
        </b>
        <p>
          {t(
            "Продуктовый резерв не заменяет сырьё цехов.",
            "Food reserves cannot replace factory inputs.",
          )}
        </p>
      </section>
    </>
  );
}
