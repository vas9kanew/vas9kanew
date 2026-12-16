import React, { useEffect, useRef, useState } from "react";
import {
  activities,
  crowd,
  firstMinute,
  outsideResident,
  residents,
  routines,
} from "../shared/residents.js";
import { districtName } from "../shared/travel.js";
import { roadNumber } from "../shared/street.js";
import { Demand } from "./demand.js";
import { foods, vitaminNames } from "../shared/food.js";
import type { Player } from "../shared/layout.js";
import "./citylife.css";

const time = (v: number) =>
  [Math.floor(v / 60) % 24, Math.floor(v) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function CityLife({
  p,
  ru,
  now,
  close,
  refresh,
  busy,
}: {
  p: Player;
  ru: boolean;
  now: number;
  close: () => void;
  refresh: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [shop, showShop] = useState(false);
  const [index, select] = useState(0);
  useEffect(() => {
    ref.current?.showModal();
    refresh();
  }, []);
  const road = roadNumber(p),
    t = (a: string, b: string) => (ru ? a : b),
    l = ru ? 0 : 1;
  // A scheduled payday may replace the player while this dialog is open.
  const [report, saveReport] = useState({
    citizens: p.citizens,
    retail: p.retail,
  });
  useEffect(() => {
    if (p.retail && p.citizens)
      saveReport({ citizens: p.citizens, retail: p.retail });
  }, [p.retail, p.citizens]);
  const all = residents(road, now),
    n = all[index],
    stats = report.citizens?.find((c) => c.room === n.room && c.home === road);
  const street = crowd(road, now).filter(outsideResident);
  const hour = Math.floor(now / 60000) % 24;
  const samples = React.useMemo(
    () =>
      Array.from(
        { length: 24 },
        (_, i) =>
          crowd(road, (i * 60 + 30) * 1000).filter(outsideResident).length,
      ),
    [road],
  );
  const job = {
    sell: t("Лавка · упаковка", "Market · packing"),
    craft: t("Мастерская · заготовки", "Workshop · prep"),
    patrol: t("Двор · доставка", "Yard · delivery"),
  };
  const start = firstMinute(road, index),
    route = routines[index];
  return (
    <dialog
      className="citylife"
      ref={ref}
      onClose={close}
      aria-label={t("Жизнь квартала", "District life")}
    >
      <div className="citytop">
        <div>
          <small>
            {districtName(road, ru)} · {road}　{time(now / 1000)}
          </small>
          <h2>{t("Жизнь квартала", "District life")}</h2>
        </div>
        <button
          aria-label={t("Обновить отчёт", "Refresh report")}
          onClick={refresh}
          disabled={busy}
        >
          ↻
        </button>
        <button
          aria-label={t("Закрыть квартал", "Close district")}
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
      </div>
      <div className="retail-tabs">
        <button aria-pressed={!shop} onClick={() => showShop(false)}>
          {t("Жители", "Residents")}
        </button>
        <button
          aria-pressed={shop}
          onClick={() => {
            showShop(true);
            refresh();
          }}
          disabled={busy}
        >
          {t("Покупатели", "Buyers")}
        </button>
      </div>
      <div className="cityscroll" key={String(shop)}>
        {shop ? (
          report.retail?.road === road ? (
            <Demand data={report.retail} ru={ru} now={now} />
          ) : (
            <p>{t("Обновить отчёт ↻", "Refresh report ↻")}</p>
          )
        ) : (
          <>
            <div className="flow">
              <b>
                {t("На улице", "Outside")} · {street.length}
              </b>
              <span>
                {t("В пути", "Walking")} ·{" "}
                {street.filter((x) => x.activity === "walk").length}
              </span>
              <div className="spark">
                {samples.map((v, i) => (
                  <i
                    key={i}
                    style={{ height: 3 + v * 4 }}
                    data-now={hour === i}
                  />
                ))}
              </div>
              <div className="hours">
                <span>00</span>
                <span>06</span>
                <span>12</span>
                <span>18</span>
                <span>24</span>
              </div>
            </div>
            <div className="cityinner">
              <b>{t("Городское общежитие", "City dormitory")}</b>
              <div className="city-roster">
                {all.map((r, i) => (
                  <button
                    key={r.id}
                    aria-pressed={index === i}
                    onClick={() => select(i)}
                  >
                    {r.name[l]}
                  </button>
                ))}
              </div>
              <article>
                <div className="citizen">
                  <div>
                    <small>
                      {t("Комната", "Room")} №{101 + index}
                    </small>
                    <h2>{n.name[l]}</h2>
                  </div>
                  <strong>{activities[n.activity][l]}</strong>
                </div>
                <div className="meters">
                  {t("Сытость", "Food")} {n.food}%　{t("Энергия", "Energy")}{" "}
                  {n.energy}%
                </div>
                <div className="timeline">
                  <div>
                    <b>{time(start)}</b>
                    {n.work !== road
                      ? t("Автобус №1", "Bus 1")
                      : t("Пешком", "Walk")}{" "}
                    → {districtName(n.work, ru)} · {n.work}
                  </div>
                  <div>
                    <b>{time(start + route.start)}</b>
                    {job[n.job]}
                  </div>
                  <div>
                    <b>{time(start + route.purchase)}</b>
                    {t("Покупки и прогулка", "Shopping and a walk")}
                  </div>
                </div>
                {stats && (
                  <>
                    <div className="outputs">
                      <div>
                        {t("Смен", "Shifts")}
                        <b>{stats.shifts}</b>
                      </div>
                      <div>
                        {t("На полку", "Stocked")}
                        <b>+{stats.units}</b>
                      </div>
                      <div>
                        {t("Покупок", "Purchases")}
                        <b>{stats.purchases}</b>
                      </div>
                    </div>
                    <p>
                      {t("Кошелёк", "Wallet")} · {stats.cash} 🪙
                      {stats.supplied && (
                        <>
                          <br />
                          {t("Последняя поставка", "Last delivery")} ·{" "}
                          {foods[stats.supplied][ru ? "ru" : "en"]} × 2
                        </>
                      )}
                    </p>
                    {stats.decision && (
                      <p className="diet21">
                        {t("Бюджет на последний обед", "Last meal budget")} ·{" "}
                        {stats.decision.budget} 🪙
                        <br />
                        {stats.decision.needs.length > 0 && (
                          <>
                            {t("Не хватало витаминов", "Needed vitamins")}{" "}
                            {stats.decision.needs
                              .map((v) => (ru ? vitaminNames[v] : v))
                              .join(", ")}
                            <br />
                          </>
                        )}
                        {stats.decision.wanted &&
                          stats.decision.wanted !== stats.meal && (
                            <>
                              {t("Нет в лавке", "Sold out")} ·{" "}
                              {foods[stats.decision.wanted][ru ? "ru" : "en"]}
                              <br />
                            </>
                          )}
                        {stats.meal ? (
                          <>
                            {foods[stats.meal][ru ? "ru" : "en"]} · −
                            {stats.decision.price} 🪙 ·{" "}
                            {stats.decision.calories} {t("ккал", "kcal")}
                          </>
                        ) : stats.decision.wanted ? (
                          t("Не нашёл замену", "No substitute")
                        ) : (
                          t(
                            "Не хватает денег после оплаты жилья",
                            "Too little left after rent",
                          )
                        )}
                      </p>
                    )}
                    {(!stats.decision || stats.unpaid) && (
                      <p>
                        {stats.unpaid
                          ? t("Не хватило бюджета на смену.", "Shift unfunded.")
                          : stats.meal
                            ? t("Куплено", "Bought") +
                              " · " +
                              foods[stats.meal][ru ? "ru" : "en"]
                            : t(
                                "После смены нажмите ↻ для обновления.",
                                "Refresh after work and shopping.",
                              )}
                      </p>
                    )}
                  </>
                )}
              </article>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
