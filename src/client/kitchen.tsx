import React, { useRef } from "react";
import { createPortal } from "react-dom";
import {
  meals,
  menu,
  packing,
  investment,
  type Kitchen,
  type Meal,
} from "../shared/kitchen.js";
import type { Player, Intent } from "../shared/layout.js";
import { foods } from "../shared/food.js";
import { wallet } from "../shared/market.js";
import { roadNumber, today } from "../shared/street.js";
import { districtName } from "../shared/travel.js";
import { Dish } from "./dish.js";
import "./kitchen.css";
export function KitchenPanel({
  p,
  ru,
  now,
  disabled,
  send,
}: {
  p: Player;
  ru: boolean;
  now: number;
  disabled: boolean;
  send: (c: Intent) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = (a: string, b: string) => (ru ? a : b);
  const act = (action: Kitchen["action"], value = 0) =>
    send({ type: "kitchen", action, value });
  const road = roadNumber(p),
    q = p.counter?.road === road ? p.counter : undefined,
    k = q?.company,
    b = k?.batch;
  const day = today(now);
  const requested = useRef<number | undefined>(undefined);
  React.useEffect(() => {
    if (
      ref.current?.open &&
      q &&
      q.day < day &&
      requested.current !== day &&
      !disabled
    ) {
      requested.current = day;
      act("view");
    }
  }, [q, day, disabled]);
  const name = (m: Meal) => foods[m][ru ? "ru" : "en"];
  const left = b ? Math.max(0, Math.ceil((b.ends - now) / 1000)) : 0;
  const messages = {
    changed: t(
      "Условия изменились. Сверьтесь с доской заказов.",
      "Terms changed. Check the order board.",
    ),
    delivered: t(
      "Партия на полке! Выручка в кассе.",
      "Delivered! Revenue credited.",
    ),
    funded: t("Деньги переведены в кассу кухни.", "Kitchen funded."),
    withdrawn: t("Деньги переведены в кошелёк.", "Cash transferred to wallet."),
  };
  return (
    <>
      <button
        className="k-open"
        disabled={disabled}
        onClick={() => {
          ref.current?.showModal();
          act("view");
        }}
      >
        {t("Моё дело", "Business")}
        {b && !left ? " ✓" : " →"}
      </button>
      {createPortal(
        <dialog ref={ref} className="grocer kitchen" aria-labelledby="k-title">
          <div className="grocer-head">
            <div>
              <small>
                {districtName(road, ru)} · {road}
              </small>
              <h2 id="k-title">{t("Моя кухня", "My kitchen")}</h2>
            </div>
            <b>{wallet(p)} 🪙</b>
            <button
              aria-label={t("Закрыть кухню", "Close kitchen")}
              onClick={() => ref.current?.close()}
            >
              ×
            </button>
          </div>
          <div className="awning" />
          <div className="grocer-note">
            {t("Бюджет лавки", "Market funds")} · {q?.fund ?? "…"}
            <button disabled={disabled} onClick={() => act("view")}>
              {t("Обновить", "Refresh")} ↻
            </button>
          </div>
          <div className="cookbook">
            {q && (
              <>
                {q.notice && (
                  <p className="k-confirm" role="status">
                    {messages[q.notice]}
                  </p>
                )}
                {!k ? (
                  <section className="k-intro">
                    <Dish id="fish" />
                    <h3>{t("Первое дело", "First venture")}</h3>
                    <p>
                      {t(
                        "Откройте кухню при этой лавке. Вложение останется в кассе на сырьё и зарплаты. Упакуйте заказ сами или наймите игрока.",
                        "Open a kitchen at this market. Your deposit covers supplies and wages. Pack an order or hire a player.",
                      )}
                    </p>
                    <button
                      disabled={disabled || wallet(p) < investment}
                      onClick={() => act("fund")}
                    >
                      {t("Открыть кухню", "Open kitchen")} · {investment} 🪙
                    </button>
                    {wallet(p) < investment && (
                      <p>
                        {t(
                          "Пополните кошелёк на смене в лавке.",
                          "Earn coins on a market shift.",
                        )}
                      </p>
                    )}
                  </section>
                ) : (
                  <>
                    <section className="k-account">
                      <div>
                        {t("Касса", "Cash")}
                        <strong>{k.cash} 🪙</strong>
                      </div>
                      <div>
                        {t("Прибыль", "Profit")}
                        <strong>+{k.profit}</strong>
                      </div>
                      <div>
                        {t("Сдано", "Delivered")}
                        <strong>{k.completed}</strong>
                      </div>
                      <div className="k-actions">
                        <button
                          disabled={disabled || wallet(p) < investment}
                          onClick={() => act("fund")}
                        >
                          {t("Внести", "Deposit")} {investment}
                        </button>
                        <button
                          disabled={disabled || !!k.offer || !k.cash}
                          onClick={() => act("withdraw")}
                        >
                          {t("Забрать", "Collect")} {k.cash}
                        </button>
                      </div>
                    </section>
                    {b && (
                      <article>
                        <Dish id={b.meal} />
                        <h3>
                          {name(b.meal)} × {b.quantity}
                        </h3>
                        <p>
                          {t("Затраты", "Cost")} {b.cost} ·{" "}
                          {t("Выручка", "Revenue")} {b.revenue}
                        </p>
                        <progress
                          max={packing.seconds}
                          value={Math.max(0, packing.seconds - left)}
                        />
                        <button
                          disabled={disabled || left > 0}
                          onClick={() => act("deliver")}
                        >
                          {left
                            ? t("Упаковка · ", "Packing · ") +
                              left +
                              t(" с", " s")
                            : t("На полку", "Deliver") +
                              " · +" +
                              b.revenue +
                              " 🪙"}
                        </button>
                      </article>
                    )}
                    {k.offer && (
                      <article>
                        <Dish id={k.offer} />
                        <h3>{name(k.offer)}</h3>
                        <p>
                          {t(
                            "Ищем упаковщика. Нажмите «Обновить», чтобы проверить отклики. Заказ закрепится при начале смены.",
                            "Hiring a packer. Refresh to check. The order is reserved when work starts.",
                          )}
                        </p>
                        <button
                          disabled={disabled}
                          onClick={() => act("cancel")}
                        >
                          {t("Снять вакансию", "Cancel listing")}
                        </button>
                      </article>
                    )}
                  </>
                )}
                {!b && !k?.offer && (
                  <>
                    <h3>{t("Заказы лавки", "Market orders")}</h3>
                    <p>
                      {t(
                        "Общие для квартала. Зарплату получает тот, кто упакует заказ за 15 с.",
                        "Shared locally. Whoever packs the order earns the wage in 15 s.",
                      )}
                    </p>
                    {meals.map((meal, i) => {
                      const r = menu[meal],
                        cost = r.materials + packing.wage;
                      const reason =
                        q.day !== today(now)
                          ? t("Новый день · обновите", "New day · refresh")
                          : !q.left[meal]
                            ? t("На сегодня всё", "Sold out today")
                            : r.revenue > q.fund
                              ? t(
                                  "Лавке не хватает средств",
                                  "Low market funds",
                                )
                              : k && k.cash < cost
                                ? t("Пополните кассу", "Deposit funds")
                                : "";
                      return (
                        <article key={meal}>
                          <Dish id={meal} />
                          <small>
                            {t("ЗАКАЗОВ", "AVAILABLE")} · {q.left[meal]}
                          </small>
                          <h3>
                            {name(meal)} × {r.quantity}
                          </h3>
                          <p>
                            {t("Сырьё", "Supplies")} −{r.materials} ·{" "}
                            {t("Зарплата", "Wage")} −{packing.wage}
                          </p>
                          <div className="k-total">
                            {t("Выручка", "Revenue")} {r.revenue}
                            <b>
                              {t("Прибыль", "Profit")} +{r.revenue - cost} 🪙
                            </b>
                          </div>
                          {reason ? (
                            <p>{reason}</p>
                          ) : (
                            k && (
                              <div className="k-actions">
                                <button
                                  disabled={disabled}
                                  onClick={() => act("cook", i)}
                                >
                                  {t("Сделать самому", "Pack myself")}
                                </button>
                                <button
                                  disabled={disabled}
                                  onClick={() => act("hire", i)}
                                >
                                  {t("Нанять", "Hire")}
                                </button>
                              </div>
                            )
                          )}
                        </article>
                      );
                    })}
                  </>
                )}
                <h3>{t("Работа у игроков", "Player jobs")}</h3>
                {!q.offers.length && (
                  <p>{t("Свободных смен пока нет.", "No open shifts yet.")}</p>
                )}
                {q.offers.map((o) => (
                  <article key={o.id}>
                    <h3>
                      {name(o.meal)} · №{o.id}
                    </h3>
                    <button
                      disabled={disabled}
                      onClick={() => act("join", o.id)}
                    >
                      {t("На смену · 15 с", "Start · 15 s")} · +{packing.wage}{" "}
                      🪙
                    </button>
                  </article>
                ))}
              </>
            )}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
