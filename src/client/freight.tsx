import { Factory, Production } from "./production.js";
import { Van, Deliveries } from "./delivery.js";
import React, { useState, useEffect, useRef } from "react";
import type { Player } from "../shared/layout.js";
import {
  types,
  cargo,
  slots,
  dailyCrates,
  type Freight,
  type Goods,
} from "../shared/freight.js";
import { today } from "../shared/street.js";
import { wallet } from "../shared/market.js";
import "./freight.css";

function Port({ progress }: { progress: number }) {
  return (
    <svg
      className="quay"
      viewBox="0 0 360 83"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path fill="#f8cd92" d="M0 0H360V83H0Z" />
      <circle r="22" cx="110" cy="33" fill="#fff3bf" />
      <path fill="#ce926d" d="M0 33 32 9 87 52 158 21 183 37 198 29 280 55H0" />
      <path fill="#638878" d="M0 27 74 53 149 42 193 49 250 23 340 47V60H0" />
      <path fill="#539e9e" d="M0 53H360V83H0Z" />
      <path
        stroke="#ffe1a4"
        strokeWidth="2"
        d="M48 59h55m-28 6h50m-26 6h45m-40 6h-18m72-17h50m-24 15h63"
      />
      <path fill="#22474a" d="M266 61h94v9h-94zm8 9h7v13h-7zm57 0h7v13h-7z" />
      <path fill="#ac5137" d="M303 37l26-12 31 14v22h-57z" />
      <path
        stroke="#30494a"
        strokeWidth="5"
        fill="none"
        d="M301 37l28-13 32 14M288 60V14h19m-18 0h-44m44 20-24-20"
      />
      <path stroke="#244344" fill="none" d="M252 14v21m-3-3q3 7 6 0" />
      <path stroke="#ffcf7e" strokeWidth="10" d="M316 41v9m14-9v9m14-9v9" />
      <path fill="#ed9d44" d="M269 47h16v13h-16zm22-4h18v17h-18z" />
      <g
        transform={`translate(${8 + progress * 173} 0)`}
        style={{ transition: "transform .5s linear" }}
      >
        <path fill="#fff0d0" d="M10 42h18v20H10zM17 36h5v8h-5z" />
        <path fill="#26555a" d="M14 46h10v5H14zM0 58h78l-9 13H9z" />
        <path fill="#da6841" d="M31 47h18v11H31zm-26 19h67l-3 5H9z" />
        <path fill="#f1ac47" d="M51 47h16v11H51z" />
        <path stroke="#eaf0cc" strokeWidth="2" d="M-2 72h74" />
      </g>
    </svg>
  );
}
export function FreightPanel({
  p,
  ru,
  now,
  busy,
  send,
  close,
}: {
  p: Player;
  ru: boolean;
  now: number;
  busy: boolean;
  send: (c: Freight) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [goods, choose] = useState<Goods>(
      p.production?.goods ?? p.productionReceipt?.goods ?? "salt",
    ),
    [qty, amount] = useState(1),
    [tab, setTab] = useState(
      p.production ? "factory" : p.haul ? "routes" : "import",
    );
  const routes = tab === "routes",
    factory = tab === "factory",
    stock = tab === "stock";
  const driving =
    (!!p.haul && !p.haul.clone) || (!!p.production && !p.production.clone);
  const refresh = () => send({ type: "freight", action: "view" });
  useEffect(() => {
    ref.current?.showModal();
    refresh();
  }, []);
  const t = (a: string, b: string) => (ru ? a : b),
    l = ru ? 0 : 1,
    d = p.depot,
    spec = cargo[goods],
    total = qty * (spec.price + spec.fee);
  const loads = d?.loads ?? [],
    used = loads.reduce((sum, x) => sum + x.qty, 0);
  const next = loads
    .filter((x) => x.due > now)
    .sort((a, b) => a.due - b.due)[0];
  const block =
    !d || d.day !== today(now)
      ? t("Обновите цены ↻", "Refresh prices ↻")
      : d.used + qty > dailyCrates
        ? t("Дневной лимит", "Daily limit")
        : used + qty > slots
          ? t("Освободите склад", "Free up storage")
          : d.remaining[goods] < qty
            ? t("Не хватает у поставщика", "Supplier stock low")
            : wallet(p) < total
              ? t("Не хватает монет", "Not enough coins")
              : "";
  const message = {
    unavailable: t(
      "Условия смены изменились. Проверьте остатки и занятость.",
      "Shift unavailable. Check supply and workers.",
    ),
    taken: t(
      "Рейс уже занят или курьер недоступен.",
      "Trip taken or courier unavailable.",
    ),
    expired: t(
      "Данные изменились. Проверьте заказ.",
      "Details changed. Check order.",
    ),
    soldout: t(
      "Другой покупатель забрал остаток.",
      "Another buyer took the last crates.",
    ),
    funds: t("Не хватает монет.", "Insufficient coins."),
    full: t("Нет места на складе.", "Storage full."),
    limit: t("Дневной лимит исчерпан.", "Daily limit reached."),
    sent: t("Партия отправлена", "Shipment booked"),
    sold: t("Оплата получена", "Payment received"),
    wait: t("Груз ещё в пути.", "Still in transit."),
  };
  useEffect(() => {
    if (d?.notice === "sent") setTab("stock");
  }, [d?.loads.length, d?.notice]);
  return (
    <dialog
      className="freight"
      ref={ref}
      onCancel={(e) => {
        if (driving) e.preventDefault();
      }}
      onClose={close}
      aria-label={t("Грузовой двор", "Freight yard")}
    >
      <div className="freight-top">
        <div>
          <small>
            {t("ПРИЧАЛ", "THE QUAY")} · {d?.hub ?? "—"}　{wallet(p)} 🪙
          </small>
          <h2>{t("Грузовой двор", "Freight yard")}</h2>
        </div>
        <button
          disabled={busy}
          aria-label={t("Обновить склад", "Refresh depot")}
          onClick={refresh}
        >
          ↻
        </button>
        <button
          disabled={driving}
          aria-label={t("Закрыть склад", "Close depot")}
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
      </div>
      <section>
        {factory ? (
          <Factory running={!!p.production} />
        ) : routes ? (
          <Van
            progress={
              p.haul
                ? Math.max(
                    0,
                    Math.min(
                      1,
                      (now - p.haul.start) / (p.haul.end - p.haul.start),
                    ),
                  )
                : p.deliveryReceipt
                  ? 1
                  : 0
            }
          />
        ) : (
          <Port
            progress={
              next
                ? Math.max(0, (now - next.start) / (next.due - next.start))
                : loads.length
                  ? 1
                  : 0
            }
          />
        )}
        <nav>
          <button
            disabled={driving}
            aria-pressed={tab === "import"}
            onClick={() => setTab("import")}
          >
            {t("Импорт", "Import")}
          </button>
          <button
            disabled={driving}
            aria-label={t("Мой склад", "Storage") + " · " + used + "/" + slots}
            aria-pressed={stock}
            onClick={() => setTab("stock")}
          >
            {t("Склад", "Storage")} {used}/{slots}
          </button>
          <button
            aria-pressed={routes}
            disabled={busy || driving}
            onClick={() => {
              setTab("routes");
              refresh();
            }}
          >
            {t("Рейсы", "Routes")}
          </button>
          <button
            aria-pressed={factory}
            disabled={busy || driving}
            onClick={() => {
              setTab("factory");
              refresh();
            }}
          >
            {t("Цеха", "Plants")}
          </button>
        </nav>
        {d && (
          <div className="manifest">
            {d.notice && !(routes && d.notice === "sold") && (
              <strong role="status">{message[d.notice]}</strong>
            )}
            {factory ? (
              <Production
                p={p}
                ru={ru}
                now={now}
                busy={busy}
                send={send}
                goods={goods}
                select={choose}
                order={() => {
                  amount(1);
                  setTab("import");
                }}
                storage={() => setTab("stock")}
                routes={() => {
                  setTab("routes");
                  refresh();
                }}
              />
            ) : routes ? (
              <>
                <Deliveries p={p} now={now} ru={ru} busy={busy} send={send} />
                {!p.haul && p.deliveryReceipt && (
                  <button
                    className="routes-link"
                    onClick={() => {
                      choose(p.deliveryReceipt!.goods);
                      setTab("factory");
                      refresh();
                    }}
                  >
                    {t("К производству", "Production")} →
                  </button>
                )}
              </>
            ) : !stock ? (
              <>
                <small>
                  {t(
                    "Остаток на три квартала · ящики",
                    "Shared by three districts · crates",
                  )}
                </small>
                {types.map((id, i) => (
                  <button
                    key={id}
                    className="goods"
                    aria-pressed={goods === id}
                    onClick={() => choose(id)}
                  >
                    <i>{["◇", "◒", "❧"][i]}</i>
                    <span>
                      <b>{cargo[id].name[l]}</b>
                      <small>
                        {cargo[id].source[l]} · {cargo[id].seconds}{" "}
                        {t("с", "s")}
                      </small>
                    </span>
                    <b>× {d.remaining[id]}</b>
                  </button>
                ))}
                <div className="count">
                  <b>{t("Ящиков", "Crates")}</b>
                  {[1, 2].map((q) => (
                    <button
                      key={q}
                      aria-pressed={qty === q}
                      onClick={() => amount(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <div className="invoice">
                  <div>
                    {t("Сырьё + доставка", "Goods + shipping")}
                    <b>
                      {spec.price * qty} + {spec.fee * qty}
                    </b>
                  </div>
                  <div>
                    {t("Выкуп кооперативом", "Co-op payout")}
                    <b>{spec.bid * qty} 🪙</b>
                  </div>
                  <div>
                    {t("Прибыль", "Profit")}
                    <b>+{spec.bid * qty - total} 🪙</b>
                  </div>
                </div>
                <button
                  className="book"
                  disabled={busy || !!block}
                  onClick={() =>
                    send({
                      type: "freight",
                      action: "order",
                      goods,
                      qty,
                      day: d.day,
                      hub: d.hub,
                    })
                  }
                >
                  {block || t("Заказать", "Order") + " · " + total + " 🪙"}
                </button>
                <small>
                  {t("Личный ввоз за сутки", "Daily imports")} · {d.used}/
                  {dailyCrates}.{" "}
                  {t(
                    "Запас обновляется в полночь. Цена выкупа закрепляется при заказе.",
                    "Stock resets at midnight. Payout locked on order.",
                  )}
                </small>
              </>
            ) : (
              <>
                {(d.notice === "sold" || p.haul) && (
                  <button
                    className="routes-link"
                    onClick={() => setTab("routes")}
                  >
                    {t("К рейсам", "View routes")} →
                  </button>
                )}
                {!loads.length && (
                  <p>
                    {t(
                      "Склад свободен. Выберите груз на вкладке «Импорт».",
                      "No shipments. Choose goods under Import.",
                    )}
                  </p>
                )}
                {loads.map((x) => (
                  <article key={x.id}>
                    <small>
                      №{x.id} · {cargo[x.goods].source[l]} →{" "}
                      {t("Причал", "The Quay")} {x.hub}
                    </small>
                    <h3>
                      {cargo[x.goods].name[l]} × {x.qty}
                    </h3>
                    {now < x.due ? (
                      <>
                        <progress
                          max={x.due - x.start}
                          value={Math.max(0, now - x.start)}
                        />
                        <b>
                          {t("В пути", "In transit")} ·{" "}
                          {Math.ceil((x.due - now) / 1000)} {t("с", "s")}
                        </b>
                      </>
                    ) : (
                      <b>{t("На складе", "In storage")}</b>
                    )}
                    <p>
                      {t("Оплачено", "Paid")} {x.paid} ·{" "}
                      {t("Прибыль", "Profit")} +{x.bid - x.paid} 🪙
                    </p>
                    {now >= x.due && (
                      <button
                        className="book"
                        disabled={busy}
                        onClick={() =>
                          send({ type: "freight", action: "sell", id: x.id })
                        }
                      >
                        {t("Продать кооперативу", "Sell to co-op")} · {x.bid} 🪙
                      </button>
                    )}
                  </article>
                ))}
                {d.last && (
                  <div className="invoice">
                    {t("Последняя продажа", "Last sale")} №{d.last.id}
                    <div>
                      {cargo[d.last.goods].name[l]} × {d.last.qty}
                      <b>+{d.last.bid} 🪙</b>
                    </div>
                  </div>
                )}
                <small>
                  {t(
                    "Груз в пути занимает место. Продажа доступна после прибытия, даже если вы вышли из игры.",
                    "Transit reserves space. Shipments arrive even while offline.",
                  )}
                </small>
              </>
            )}
          </div>
        )}
      </section>
    </dialog>
  );
}
