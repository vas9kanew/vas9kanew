import React from "react";
import { dayLength } from "../shared/day.js";
import { locals, type Register } from "../shared/residents.js";
import { recipes } from "../shared/production.js";
import { foods } from "../shared/food.js";
import type { Retail } from "../shared/demand.js";
import { cargo } from "../shared/freight.js";
import { sidePolicy } from "../shared/sidejob.js";
import { roles, isRole } from "../shared/work.js";
import type { Trade } from "../shared/sidejob.js";
import { clock, NoteLabel } from "./day.js";
import "./chronicle.css";
export function titleFor(trade: Trade, ru: boolean) {
  const key = ru ? "ru" : "en";
  if (isRole(trade)) return roles[trade][key];
  if (trade === "repair") return ru ? "Ремонт дома" : "Home repair";
  const spec = recipes[trade];
  return foods[spec.food][key] + " × " + spec.qty;
}
export function reasonFor(trade: Trade, ru: boolean) {
  if (isRole(trade))
    return ru ? "Лавка · лучшая доступная ставка" : "Shop · best available pay";
  if (trade === "repair")
    return ru
      ? "Заявка жильцов ждала больше минуты"
      : "Repair waiting for a minute";
  return ru
    ? "В лавке осталось не больше двух порций"
    : "At most two portions left";
}
function LocalNeeds({ shop, ru }: { shop: Retail; ru: boolean }) {
  const local = shop.local;
  if (!local) return null;
  const t = (a: string, b: string) => (ru ? a : b);
  const item = recipes[local.goods];
  const needs = shop.stock[item.food] <= sidePolicy.lowStock;
  const threshold = roles.pack.wage * (sidePolicy.reserveShifts + 1);
  return (
    <div className="needs27">
      <b>{t("Работа в квартале", "Local work")}</b>
      <div>
        {t("Цех", "Workshop")} ·{" "}
        {local.running
          ? t("партия в работе", "batch in progress")
          : !needs
            ? t("товара достаточно", "enough stock")
            : !local.raw
              ? t("нет сырья", "out of supplies") +
                " — " +
                cargo[local.goods].name[ru ? 0 : 1]
              : local.fund < item.wage
                ? t("не хватает денег", "insufficient funds")
                : t("нужен работник", "operator needed")}
      </div>
      <div>
        {t("Ремонт · открыто заявок", "Open repairs")} · {local.repairs}
      </div>
      <div>
        {t("Лавка", "Shop")} ·{" "}
        {local.staffed
          ? t("подработка уже занята сегодня", "today’s job was taken")
          : local.fund < threshold
            ? t("на подработку не хватает ", "short by ") +
              (threshold - local.fund) +
              " ●"
            : t("есть бюджет на подработку", "extra shift funded")}
      </div>
    </div>
  );
}
export function Chronicle({
  retail,
  roster,
  now,
  ru,
  choose,
}: {
  retail?: Retail;
  roster: Register[];
  now: number;
  ru: boolean;
  choose: (i: number) => void;
}) {
  const [only, filter] = React.useState(false);
  const t = (a: string, b: string) => (ru ? a : b);
  const names = locals(roster[0].home);
  const events = roster
    .flatMap((r) =>
      (r.diary?.notes ?? [])
        .filter((n) => now - n.at < dayLength)
        .map((n) => ({ ...n, room: r.room })),
    )
    .sort((a, b) => b.at - a.at);
  const extra = events.filter((n) => n.trade);
  const lines = only ? extra : events;
  return (
    <details className="chronicle">
      <summary>
        {t("Хроника квартала", "District journal")}{" "}
        <span>{t("За сутки", "Last 24h")}</span>
      </summary>
      <div className="filter27">
        {[false, true].map((b) => (
          <button
            key={String(b)}
            aria-pressed={b === only}
            onClick={() => filter(b)}
          >
            {b ? t("Подработки", "Side jobs") : t("Все события", "All events")}{" "}
            {!b && " · " + events.length}
          </button>
        ))}
      </div>
      {only && retail && <LocalNeeds shop={retail} ru={ru} />}
      {!lines.length && (
        <p>
          {only
            ? t(
                "Заявок пока не брали. Жители ищут работу на прогулке и в перерывах.",
                "No jobs taken yet. Residents look for work during breaks.",
              )
            : t("Событий за сутки пока нет.", "No recent events.")}
        </p>
      )}
      <div className="log27">
        {lines.slice(0, 12).map((n, i) => (
          <button key={i} onClick={() => choose(n.room - 1)}>
            <time>{clock(n.at)}</time>
            <span>
              <b>{names[n.room - 1].name[ru ? 0 : 1]}</b> ·{" "}
              {n.trade
                ? n.kind === "accepted"
                  ? t("Начало работы", "Started")
                  : t("Выплата", "Paid")
                : null}
              {!n.trade && <NoteLabel kind={n.kind} ru={ru} />}
              {n.trade && (
                <>
                  <br />
                  {titleFor(n.trade, ru)}
                  <div className="hint27">{reasonFor(n.trade, ru)}</div>
                </>
              )}
              {n.food && " · " + foods[n.food][ru ? "ru" : "en"]}
            </span>
            <strong data-cost={n.delta < 0}>
              {n.delta ? (n.delta > 0 ? "+" : "") + n.delta + " ●" : "›"}
            </strong>
          </button>
        ))}
      </div>
      <div className="hint27">
        {t(
          "До 12 последних событий из журналов жителей. Нажми на запись, чтобы открыть карточку.",
          "Up to 12 recent entries from residents’ logs. Tap to see a profile.",
        )}
      </div>
    </details>
  );
}
