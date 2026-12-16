import React, { useState, useRef } from "react";
import { createPortal } from "react-dom";
import type { Player, Intent } from "../shared/layout.js";
import { products, cost, prices, wallet } from "../shared/market.js";
import {
  missingVitamins,
  foods,
  vitaminNames,
  type Food,
} from "../shared/food.js";
import { coolerLimit, gear } from "../shared/gear.js";
import { lifeAt } from "../shared/life.js";
import { districtName } from "../shared/travel.js";
import { today } from "../shared/street.js";
import { Dish } from "./dish.js";
import "./shop.css";

export function Shop({
  p,
  ru,
  now,
  send,
  disabled,
}: {
  p: Player;
  ru: boolean;
  now: number;
  send: (c: Intent) => void;
  disabled: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, set] = useState<Food[]>([]);
  const [previous, start] = useState<number | undefined>();
  const t = (a: string, b: string) => (ru ? a : b);
  const q = p.quote?.revision === previous ? undefined : p.quote;
  const cash = wallet(p),
    total = cost(items, q?.rates),
    used = gear(p).cooler.length;
  const low = missingVitamins(lifeAt(p.life, now).nutrition);
  const receipt = q?.result === "sold" && p.receipt;
  const expired = q && q.day !== today(now);
  const shortage = products.some(
    (id) => items.filter((x) => x === id).length > (q?.stock[id] ?? 0),
  );
  const overLimit = products.some(
    (id) =>
      items.filter((k) => k === id).length > (q?.limits?.[id] ?? Infinity),
  );
  const warning = overLimit
    ? t(
        "Резерв · одна порция на героя. Уменьши заказ или обнови витрину.",
        "Reserve · one per hero. Reduce order or refresh.",
      )
    : expired
      ? t("Новый день. Обнови витрину", "New day. Refresh stock")
      : shortage
        ? t(
            "Уменьши количество или обнови витрину",
            "Reduce quantity or refresh",
          )
        : total > cash
          ? t("Не хватает монет", "Insufficient funds")
          : used + items.length > coolerLimit || used === coolerLimit
            ? t("Мини-холодильник полон", "Cooler full")
            : "";
  function refresh(reset = true) {
    start(p.quote?.revision);
    if (reset) set([]);
    send({ type: "browse" });
  }
  return (
    <>
      <button
        disabled={disabled}
        onClick={() => {
          ref.current?.showModal();
          refresh();
        }}
      >
        {t("Купить продукты", "Buy food")}
      </button>
      {createPortal(
        <dialog className="grocer" ref={ref} aria-label={t("Лавка", "Market")}>
          <div className="grocer-head">
            <div>
              <small>
                {districtName(q?.road ?? 1, ru).toUpperCase()} · {q?.road}
              </small>
              <h2>{t("Лавка", "Market")}</h2>
            </div>
            <b>{cash} 🪙</b>
            <button
              aria-label={t("Закрыть лавку", "Close market")}
              onClick={() => ref.current?.close()}
            >
              ×
            </button>
          </div>
          {!q ? (
            <p>{t("Проверяем остатки…", "Checking stock…")}</p>
          ) : receipt ? (
            <div className="ticket" role="status">
              <h2>
                {t("Чек", "Receipt")} №{receipt.number}
              </h2>
              {products.map((id) => {
                const n = receipt.items.filter((x) => x === id).length;
                return (
                  n > 0 && (
                    <p key={id}>
                      {foods[id][ru ? "ru" : "en"]} × {n}
                    </p>
                  )
                );
              })}
              <b>−{receipt.total} 🪙</b>
              <p>
                {t(
                  "Покупки в мини-холодильнике. Дома их можно переложить в холодильник.",
                  "Food is in your cooler. Unpack at your home fridge.",
                )}
              </p>
              <button disabled={disabled} onClick={() => refresh()}>
                {t("К витрине", "Keep shopping")}
              </button>
            </div>
          ) : (
            <>
              <div className="grocer-note">
                {t("Остатки квартала", "District stock")}
                <button disabled={disabled} onClick={() => refresh(false)}>
                  {t("Обновить", "Refresh")} ↻
                </button>
              </div>
              <div className="grocer-list">
                {products.map((id) => {
                  const name = foods[id][ru ? "ru" : "en"],
                    count = items.filter((x) => x === id).length;
                  return (
                    <div key={id}>
                      <Dish id={id} />
                      <div>
                        <strong>{name}</strong>
                        <div className="tags">
                          {foods[id].vitamins.map((v) => (
                            <span
                              key={v}
                              data-vit={v}
                              data-low={low.includes(v)}
                            >
                              {ru ? vitaminNames[v] : v}
                            </span>
                          ))}{" "}
                          {foods[id].calories} {t("ккал", "kcal")}
                        </div>
                        <b>
                          {q.rates?.[id] ?? prices[id]} 🪙
                          {q.rates && q.rates[id] !== prices[id]
                            ? q.rates[id] > prices[id]
                              ? " ↑"
                              : " ↓"
                            : ""}
                        </b>{" "}
                        · {t("ост.", "left")} {q.stock[id]}
                        {q.limits?.[id] !== undefined && (
                          <div>
                            {t("Резерв · можно взять ", "Relief · limit ")}
                            {q.limits[id]} · 30 {t("с", "s")}
                          </div>
                        )}
                      </div>
                      <button
                        aria-label={t("Убрать ", "Remove ") + name}
                        disabled={!count || disabled}
                        onClick={() =>
                          set(items.filter((_, i) => i !== items.indexOf(id)))
                        }
                      >
                        −
                      </button>
                      <b>{count}</b>
                      <button
                        aria-label={t("Добавить ", "Add ") + name}
                        disabled={
                          disabled ||
                          expired ||
                          count >= q.stock[id] ||
                          count >= (q.limits?.[id] ?? Infinity) ||
                          used + items.length >= coolerLimit
                        }
                        onClick={() => set([...items, id])}
                      >
                        +
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="grocer-pay">
                <div>
                  {t("Мини-холодильник", "Cooler")} · {used + items.length}/
                  {coolerLimit}　{t("Останется", "Left")} {cash - total} 🪙
                </div>
                <div role="status">
                  {warning ||
                    (q.result === "price"
                      ? t(
                          "Цена изменилась. Проверьте сумму и подтвердите ещё раз.",
                          "Price changed. Check the total and confirm again.",
                        )
                      : q.result !== "open"
                        ? t(
                            "Покупка отменена. Проверь новые остатки.",
                            "Order cancelled. Check updated stock.",
                          )
                        : "")}
                </div>
                <button
                  disabled={disabled || !!warning || !items.length}
                  onClick={() =>
                    send({ type: "buy", items, day: q.day, road: q.road })
                  }
                >
                  {t("Купить", "Buy")} · {total} 🪙
                </button>
              </div>
            </>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}
