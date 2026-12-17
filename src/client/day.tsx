import React from "react";
import {
  dayLength,
  fullness,
  budget,
  type Diary,
  type Note,
} from "../shared/day.js";
import { foods } from "../shared/food.js";
import "./day.css";

const labels: Record<Note["kind"], string[]> = {
  accepted: ["Беру подработку", "Taking a side job"],
  extra: ["Оплата подработки", "Side job paid"],
  covered: ["Подмена оплачена", "Cover paid"],
  cover: ["Выхожу на замену", "Cover accepted"],
  cancel: ["Отмена до начала", "Cancelled before start"],
  leave: ["Досрочный уход", "Left early"],
  handoff: ["Передача смены", "Handed over"],
  reserved: ["Зарплата отложена", "Pay reserved"],
  refused: ["Нет бюджета · смена отменена", "No funds · shift cancelled"],
  wage: ["На руки", "Take-home pay"],
  unpaid: ["В кассе нет денег на смену", "Employer short of funds"],
  meal: ["Еда", "Meal"],
  empty: ["Нет доступной еды", "No affordable stock"],
  save: ["Бережёт запас монет", "Protecting savings"],
  home: ["Переезд в студию", "Moved to studio"],
  renew: ["Продление аренды", "Lease renewed"],
  dorm: ["Возврат в общежитие", "Back to dorm"],
  shift: ["Смена", "Shift"],
  haul: ["Перевозка", "Delivery"],
  repair: ["Ремонт", "Repairs"],
  production: ["Цех", "Production"],
  sleep: ["Лимит работы на сегодня", "Daily work limit"],
  room: ["Нужна кровать", "Needs a bed"],
  food: ["Ищет продукты", "Looking for food"],
  work: ["Поиск работы", "Looking for work"],
  fund: ["Не хватает монет", "Short on cash"],
  rest: ["Перерыв", "Break"],
};
export function NoteLabel({ kind, ru }: { kind: Note["kind"]; ru: boolean }) {
  return <>{labels[kind][ru ? 0 : 1]}</>;
}
export const clock = (at: number) =>
  [Math.floor(at / 60000) % 24, Math.floor(at / 1000) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export function Day({
  diary,
  now,
  ru,
  cash,
  rent,
  fare = 0,
  next,
  goal,
  children,
}: {
  diary?: Diary;
  now: number;
  ru: boolean;
  cash: number;
  rent: number;
  fare?: number;
  next: string;
  goal: string;
  children?: React.ReactNode;
}) {
  const l = ru ? 0 : 1;
  const { reserve, available } = budget(cash, rent, fare);
  const full = Math.round(fullness(diary, now));
  return (
    <div className="day25">
      <div className="day25-head">
        <strong>{ru ? "Свой день" : "My day"}</strong>
        <span>{clock(now)}</span>
      </div>
      <div className="day25-priority">{goal}</div>
      <div className="day25-track">
        <i
          style={{
            width: full + "%",
            background: full < 45 ? "#bd542d" : "#257d64",
          }}
        />
      </div>
      <div className="day25-label">
        {ru ? "Сытость" : "Satiety"} {full}%
      </div>
      <div className="day25-money">
        {[
          [ru ? "Кошелёк" : "Wallet", cash],
          [ru ? "Нужно" : "Needed", reserve],
          [ru ? "Свободно" : "Free", available],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v} ●</strong>
          </div>
        ))}
      </div>
      <div className="day25-label">
        {ru ? "Жильё" : "Lodging"} {rent} · {ru ? "Дорога" : "Travel"} {fare}
        {cash < reserve
          ? " · " + (ru ? "Не хватает " : "Short ") + (reserve - cash)
          : ""}
      </div>
      {children}
      <div className="day25-next">{next}</div>
      <details>
        <summary>
          {ru ? "Журнал решений" : "Decision log"} · {diary?.notes.length ?? 0}
        </summary>
        {!diary &&
          (ru
            ? "Здесь появятся первые решения."
            : "Waiting for the first decision.")}
        {diary?.notes.map((n, i) => {
          const ago =
            Math.floor(now / dayLength) - Math.floor(n.at / dayLength);
          return (
            <div className="day25-line" key={i}>
              <span>
                {ago > 0 ? "−" + ago + (ru ? " д. " : " d ") : ""}
                {clock(n.at)}
              </span>
              <span>
                {labels[n.kind][l]}
                {n.food ? " · " + foods[n.food][ru ? "ru" : "en"] : ""}
                {n.road ? " №" + n.road : ""}
              </span>
              <strong>
                {n.delta ? (n.delta > 0 ? "+" : "") + n.delta : "—"}
              </strong>
            </div>
          );
        })}
      </details>
    </div>
  );
}
