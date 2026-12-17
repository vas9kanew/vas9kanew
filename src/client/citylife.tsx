import { Chronicle, titleFor, reasonFor } from "./chronicle.js";
import React, { useEffect, useRef, useState } from "react";
import {
  activities,
  crowd,
  firstMinute,
  outsideResident,
  residents,
  routine,
} from "../shared/residents.js";
import { HousingBoard, address } from "./lodging.js";
import { districtName } from "../shared/travel.js";
import { roadNumber } from "../shared/street.js";
import { Demand } from "./demand.js";
import { foods, vitaminNames } from "../shared/food.js";
import type { Player } from "../shared/layout.js";
import "./citylife.css";
import { Day, clock } from "./day.js";
import { fullness } from "../shared/day.js";
import { commuteCost, studioPrice, minimumCash } from "../shared/lodging.js";
import { hostel } from "../shared/team.js";
import { Planner } from "./balance.js";

const time = (v: number) =>
  [Math.floor(v / 60) % 24, Math.floor(v) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function CityLife({
  audit,
  homes,
  p,
  ru,
  now,
  close,
  refresh,
  suggest,
  busy,
}: {
  audit: () => void;
  homes?: boolean;
  p: Player;
  ru: boolean;
  now: number;
  close: () => void;
  refresh: () => void;
  suggest: (road: number, room: number) => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, showTab] = useState<"balance" | "people" | "shop" | "homes">(
    homes ? "homes" : "people",
  );
  const [snapshot, save] = useState(p.balance);
  React.useEffect(() => {
    if (p.balance) save(p.balance);
  }, [p.balance]);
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
    vacant: p.vacantStudios,
    citizens: p.citizens,
    retail: p.retail,
  });
  useEffect(() => {
    if (p.retail && p.citizens)
      saveReport({
        vacant: p.vacantStudios,
        citizens: p.citizens,
        retail: p.retail,
      });
  }, [p.retail, p.citizens, p.vacantStudios]);
  const all = residents(road, now),
    n = all[index],
    stats = report.citizens?.find((c) => c.room === n.room && c.home === road);
  const roster = report.citizens?.filter((c) => c.home === road) ?? [];
  const locked = roster.reduce(
    (sum, r) =>
      sum +
      (r.reserved ?? 0) +
      (r.relief?.wage ?? 0) +
      (r.assignment?.wage ?? 0),
    0,
  );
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
    route = routine(road, index);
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
          onClick={tab === "balance" ? audit : refresh}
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
        <button
          aria-pressed={tab === "people"}
          onClick={() => showTab("people")}
        >
          {t("Жители", "Residents")}
        </button>
        <button
          aria-pressed={tab === "shop"}
          onClick={() => {
            showTab("shop");
            refresh();
          }}
          disabled={busy}
        >
          {t("Покупатели", "Buyers")}
        </button>
        <button
          disabled={busy}
          aria-pressed={tab === "homes"}
          onClick={() => {
            showTab("homes");
            refresh();
          }}
        >
          {t("Жильё", "Housing")}
        </button>
        <button
          disabled={busy}
          aria-pressed={tab === "balance"}
          onClick={() => {
            showTab("balance");
            audit();
          }}
        >
          {t("Баланс", "Balance")}
        </button>
      </div>
      <div className="cityscroll" key={tab}>
        {tab === "balance" ? (
          snapshot ? (
            <Planner b={snapshot} ru={ru} now={now} />
          ) : (
            <p>
              {t("Загрузка отчёта · обновить ↻", "Loading report · refresh ↻")}
            </p>
          )
        ) : tab === "homes" ? (
          <HousingBoard
            road={road}
            ru={ru}
            all={all}
            vacant={report.vacant}
            rows={report.citizens ?? []}
            now={now}
            selected={index}
            select={select}
            offer={(room) => suggest(road, room)}
            busy={busy}
            outcome={p.recommendation}
          />
        ) : tab === "shop" ? (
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
              {roster.length > 0 && (
                <div className="payroll26">
                  <div>
                    {t("На смене", "On shift")}
                    <b>
                      {
                        roster.filter(
                          (r) => r.reserved || r.relief || r.assignment,
                        ).length
                      }{" "}
                      / {roster.length}
                    </b>
                  </div>
                  <div>
                    {t("Отложено", "Reserved")}
                    <b>{locked} ●</b>
                  </div>
                  <div>
                    {t("Подмены", "Covers")}
                    <b>{roster.reduce((v, r) => v + (r.covers ?? 0), 0)}</b>
                  </div>
                </div>
              )}
              {roster.length > 0 && (
                <Chronicle
                  retail={report.retail}
                  roster={roster}
                  now={now}
                  ru={ru}
                  choose={(i) => {
                    select(i);
                    requestAnimationFrame(() =>
                      ref.current
                        ?.querySelector(".city-roster")
                        ?.scrollIntoView({ block: "start" }),
                    );
                  }}
                />
              )}
              <b>{t("Жители квартала", "Local residents")}</b>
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
                    <small>{address(stats?.rental, index + 1, ru)}</small>
                    <h2>{n.name[l]}</h2>
                  </div>
                  <strong>
                    {stats?.assignment
                      ? titleFor(stats.assignment.trade, ru)
                      : stats?.relief
                        ? t("На подмене", "Covering")
                        : stats?.unpaid &&
                            ["sell", "craft", "patrol"].includes(n.activity)
                          ? t("Нет смены", "No shift")
                          : activities[n.activity][l]}
                  </strong>
                </div>
                <div className="meters">
                  {t("Энергия", "Energy")} {n.energy}%
                </div>
                {stats && (
                  <div
                    className="contract26"
                    data-idle={
                      !!stats.unpaid && !stats.relief && !stats.assignment
                    }
                  >
                    {stats.assignment
                      ? t("До ", "Until ") +
                        clock(stats.assignment.end) +
                        " · +" +
                        stats.assignment.wage +
                        " ●"
                      : stats.relief
                        ? t("Подмена до ", "Cover until ") +
                          clock(stats.relief.end) +
                          " · +" +
                          stats.relief.wage +
                          " ●"
                        : stats.reserved
                          ? t("На зарплату отложено ", "Pay reserved · ") +
                            stats.reserved +
                            " ●"
                          : stats.unpaid
                            ? t(
                                "Смену не открыли · не хватает денег",
                                "Shift not funded",
                              )
                            : stats.action === "start"
                              ? t("Проверка бюджета в ", "Budget check at ") +
                                clock(stats.due!)
                              : stats.action === "finish"
                                ? t(
                                    "Смена по прежним условиям",
                                    "Existing shift",
                                  )
                                : t("Смена закрыта", "Off duty")}
                    {!!stats.covers && (
                      <div>
                        {t("Завершено подмен", "Covers completed")} ·{" "}
                        {stats.covers}
                      </div>
                    )}
                  </div>
                )}
                <div className="timeline">
                  <div>
                    <b>{time(start)}</b>
                    {commuteCost(road, n.work) > 0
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
                    <Day
                      key={n.room}
                      diary={stats.diary}
                      now={now}
                      ru={ru}
                      cash={stats.cash}
                      rent={stats.rental ? studioPrice.total : hostel}
                      fare={commuteCost(n.home, n.work)}
                      goal={
                        stats.assignment
                          ? reasonFor(stats.assignment.trade, ru)
                          : stats.action === "supper"
                            ? t(
                                "После неудачной покупки проверю лавку у дома",
                                "Retry the shop near home",
                              )
                            : fullness(stats.diary, now) < 45
                              ? t(
                                  "В приоритете сытная еда",
                                  "Prioritising a filling meal",
                                )
                              : stats.unpaid
                                ? t(
                                    "Нет смены · берегу деньги на жильё",
                                    "Shift unavailable · protecting rent money",
                                  )
                                : stats.rental
                                  ? t(
                                      "Коплю на продление аренды",
                                      "Saving for lease renewal",
                                    )
                                  : stats.cash >= minimumCash(n.home, n.work)
                                    ? t(
                                        "После смены проверю свободные студии",
                                        "Check available studios after work",
                                      )
                                    : t("Моя цель — студия", "Goal · studio") +
                                      " · " +
                                      stats.cash +
                                      " / " +
                                      minimumCash(n.home, n.work) +
                                      " ●"
                      }
                      next={
                        stats.due
                          ? stats.due < now
                            ? t("Обновите отчёт ↻", "Refresh report ↻")
                            : clock(stats.due) +
                              " · " +
                              (stats.assignment
                                ? t("Расчёт за подработку", "Side job payment")
                                : stats.action === "cover"
                                  ? t("Оплата подмены", "Cover pay")
                                  : stats.action === "start"
                                    ? t("Начало смены", "Shift starts")
                                    : stats.action === "finish"
                                      ? t("Расчёт за смену", "Shift settlement")
                                      : stats.action === "supper"
                                        ? t("Лавка у дома", "Home market")
                                        : t("Покупка еды", "Buy groceries"))
                          : "↻"
                      }
                    />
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
