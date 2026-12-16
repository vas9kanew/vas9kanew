import React, { useState } from "react";
import {
  locals,
  firstMinute,
  workplace,
  routines,
} from "../shared/residents.js";
import { dayMinutes } from "../shared/life.js";
import { type Retail, condition, offered } from "../shared/demand.js";
import { foods, type Food } from "../shared/food.js";
import { prices, products } from "../shared/market.js";
import { plants } from "../shared/delivery.js";
import { recipes } from "../shared/production.js";
import { types } from "../shared/freight.js";
import { today } from "../shared/street.js";
import { Dish } from "./dish.js";
import "./demand.css";

export function Demand({
  data,
  ru,
  now,
}: {
  data: Retail;
  ru: boolean;
  now: number;
}) {
  const t = (a: string, b: string) => (ru ? a : b),
    { ledger, stock, rates } = data;
  const [filter, setFilter] = useState<"all" | "low" | "extra">("all");
  const [selected, select] = useState<Food>();
  const goods = types[(data.road - 1) % 3],
    local = recipes[goods].food;
  const ids = products.filter((id) => offered(data.road, id));
  const minute = Math.floor(now / 1000) % dayMinutes;
  const next = React.useMemo(() => {
    const road = data.road,
      prev = road % 3 === 1 ? road + 2 : road - 1;
    return routines
      .map((r, i) => {
        const home = workplace(road, i) === road ? road : prev;
        const at = Math.floor(firstMinute(home, i) + r.purchase) % dayMinutes;
        return {
          name: locals(home)[i].name[ru ? 0 : 1],
          time: [Math.floor(at / 60), at % 60]
            .map((n) => String(n).padStart(2, "0"))
            .join(":"),
          wait: (at - minute + dayMinutes) % dayMinutes,
        };
      })
      .sort((a, b) => a.wait - b.wait)[0];
  }, [data.road, ru, minute]);
  const sales = Object.values(ledger.items),
    income = sales.reduce((s, x) => s + x.income, 0),
    missed = sales.reduce((s, x) => s + x.missed, 0);
  const yesterday =
    ledger.previous &&
    Object.values(ledger.previous.items).reduce((s, x) => s + x.income, 0);
  const item = ledger.items[local],
    cost = (item?.cost ?? 0) / 100,
    margin = (item?.income ?? 0) - cost;
  const shown = ids
    .filter(
      (id) =>
        filter === "all" ||
        (filter === "low"
          ? ["low", "empty"].includes(condition(id, stock[id]))
          : condition(id, stock[id]) === "extra"),
    )
    .sort(
      (a, b) => (ledger.items[b]?.sold ?? 0) - (ledger.items[a]?.sold ?? 0),
    );
  const money = (n: number) =>
    n.toLocaleString(ru ? "ru" : "en", { maximumFractionDigits: 2 });
  const labels = {
    empty: t("Нет", "Out"),
    low: t("Мало", "Low"),
    extra: t("Избыток", "Surplus"),
    normal: t("В наличии", "In stock"),
  };
  return (
    <div className="demand">
      <div className="retail-head">
        <small>
          {ledger.day === today(now)
            ? t("Выручка за игровые сутки", "Today's revenue")
            : t("Новые сутки · обновите ↻", "New day · refresh ↻")}
        </small>
        <div>
          <b>{income} 🪙</b>
          <span>
            {t("Вчера", "Yesterday")} {yesterday ?? "—"}
          </span>
        </div>
        <div className="retail-bars">
          {[ledger.residents, ledger.players, ledger.clones].map((n, i) => (
            <i key={i} style={{ flex: n }} />
          ))}
        </div>
        <div className="retail-buyers">
          {[
            t("Жители", "Residents"),
            t("Игроки", "Players"),
            t("Клоны", "Clones"),
          ].map((name, i) => (
            <span key={name}>
              {name} · {[ledger.residents, ledger.players, ledger.clones][i]}
            </span>
          ))}
        </div>
        <p>
          {t("Продано", "Sold")} ·{" "}
          {ledger.residents + ledger.players + ledger.clones}
          {" · "}
          {t("Не нашли", "Unfilled")} · {missed}
        </p>
      </div>
      <small>
        {t("Следующий визит", "Next visit")} ·{" "}
        <b>
          {next.name} · {next.time}
        </b>
      </small>
      <div className="profit21">
        <Dish id={local} />
        <div>
          <b>{plants[goods][ru ? 0 : 1]}</b>
          <small>
            {t("Валовая прибыль", "Gross profit")} · {money(margin)} 🪙
          </small>
          <small>
            {t("Продажи", "Sales")} {item?.income ?? 0} − {t("затраты", "cost")}{" "}
            {money(cost)}
          </small>
        </div>
      </div>
      <div className="retail-filters">
        {(["all", "low", "extra"] as const).map((f, i) => (
          <button
            key={f}
            aria-pressed={f === filter}
            onClick={() => setFilter(f)}
          >
            {
              [
                t("Все", "All"),
                t("Дефицит", "Shortage"),
                t("Избыток", "Surplus"),
              ][i]
            }
          </button>
        ))}
      </div>
      {shown.map((id) => {
        const state = condition(id, stock[id]),
          entry = ledger.items[id],
          change = rates[id] - prices[id];
        return (
          <button
            key={id}
            className="retail-row"
            aria-expanded={selected === id}
            onClick={() => select(selected === id ? undefined : id)}
          >
            <Dish id={id} />
            <span>
              <b>{foods[id][ru ? "ru" : "en"]}</b>
              <small data-level={state}>
                {labels[state]} · {stock[id]}　{t("Продано", "Sold")}{" "}
                {entry?.sold ?? 0}
              </small>
            </span>
            <b>
              {rates[id]} 🪙
              {change !== 0 && (
                <small>
                  {change > 0 ? "↑ +" : "↓ "}
                  {change}
                </small>
              )}
            </b>
            {selected === id && (
              <span className="retail-more">
                {t("Выручка", "Revenue")} {entry?.income ?? 0} 🪙 ·{" "}
                {t("Не нашли", "Unfilled")} {entry?.missed ?? 0}
                <br />
                {t("Базовая цена", "Base price")} {prices[id]} ·{" "}
                {change > 0
                  ? t("Спрос при малом остатке", "High demand, low stock")
                  : change < 0
                    ? t("Скидка за избыток", "Surplus discount")
                    : t("Без изменения", "No adjustment")}
              </span>
            )}
          </button>
        );
      })}
      {!shown.length && (
        <p>{t("Таких товаров сейчас нет.", "No matching items right now.")}</p>
      )}
      <p>
        {t(
          "Считаем порции. «Не нашли» — житель хотел купить товар, но полка была пуста. Прибыль цеха учитывает сырьё, доставку и зарплату за проданные порции.",
          "Counts are portions. Unfilled means a resident’s first choice was sold out. Plant profit deducts ingredients, transport and wages for sold portions.",
        )}
      </p>
    </div>
  );
}
