import React, { useState } from "react";
import {
  quoteExit,
  standing,
  type RecordBook,
  type Release,
} from "../shared/relief.js";
import { locals } from "../shared/residents.js";
import type { Shift } from "../shared/work.js";
import "./relief.css";

export function Result({ book, ru }: { book?: RecordBook; ru: boolean }) {
  const e = book?.exit;
  if (!e) return null;
  const name = e.room ? locals(e.road)[e.room - 1].name[ru ? 0 : 1] : undefined;
  return (
    <div className="slip26" role="status">
      {e.mode === "cancel"
        ? ru
          ? "Смена отменена"
          : "Shift cancelled"
        : e.mode === "handoff"
          ? (ru ? "На замене" : "Cover") +
            " · " +
            name +
            " +" +
            e.balance +
            " ●"
          : ru
            ? "Уход со смены"
            : "Left early"}
      <br />
      {ru ? "На руки" : "Paid"} +{e.pay} ● · {ru ? "Доверие" : "Trust"}{" "}
      {e.change}
    </div>
  );
}
export function ReleasePanel({
  s,
  book,
  clone = false,
  now,
  ru,
  busy,
  failed,
  send,
}: {
  s: Shift;
  book?: RecordBook;
  clone?: boolean;
  now: number;
  ru: boolean;
  busy: boolean;
  failed?: number;
  send: (c: Release) => void;
}) {
  const [confirm, ask] = useState(false);
  if (!s.retail || now >= s.ends) return null;
  const before = now < s.started,
    t = (a: string, b: string) => (ru ? a : b);
  const q = quoteExit(s, now),
    trust = standing(book, s.road);
  const act = (mode: Release["mode"]) =>
    send({ type: "release", id: s.id, clone, mode });
  return (
    <details
      className="release26"
      onToggle={(e) => {
        if (!e.currentTarget.open) ask(false);
      }}
    >
      <summary>
        {t("Управление сменой", "Manage shift")} · {q.earned}/{s.wage} ●
      </summary>
      <div className="choices26">
        <div className="reserve26">
          {t("Отложено", "Reserved")} {s.wage} ●{" "}
          <span>
            {t("Доверие", "Trust")} {trust.trust}
          </span>
        </div>
        <div className="line26">
          <i style={{ width: q.progress * 100 + "%" }} />
        </div>
        <div>
          {t(
            "Два ухода за пять смен закроют кассу до двух полных смен подряд.",
            "Two walkouts in five shifts lock cashier duty until two consecutive full shifts.",
          )}
        </div>
        {before ? (
          <button disabled={busy} onClick={() => act("cancel")}>
            {t("Отменить до начала · 0 ●", "Cancel before start · 0 ●")}
          </button>
        ) : (
          <>
            <button
              className="offer26"
              disabled={busy}
              onClick={() => act("handoff")}
            >
              {t("Найти замену", "Find cover")} · +{q.earned} ●
            </button>
            <div>
              {failed === s.id
                ? t(
                    "Свободных нет. Смена продолжается.",
                    "No one available. Shift continues.",
                  )
                : t(
                    "Если найдётся замена, смена сразу перейдёт к ней. Доверие сохранится.",
                    "An available worker takes over immediately. Trust stays intact.",
                  )}
            </div>
            <button
              className="quit26"
              disabled={busy}
              onClick={() => (confirm ? act("leave") : ask(true))}
            >
              {confirm
                ? t("Подтвердить уход", "Confirm exit")
                : t("Уйти сейчас", "Leave now")}{" "}
              · +{q.pay} ●
            </button>
            <div>
              {t("Потеря премии", "Lost bonus")} {q.penalty} ● ·{" "}
              {t("Доверие", "Trust")} {q.change}
            </div>
            {confirm && (
              <button disabled={busy} onClick={() => ask(false)}>
                {t("Остаться на смене", "Keep working")}
              </button>
            )}
          </>
        )}
        <div>
          {t(
            "Полная смена даёт +1 доверия и опыт. Расчёт в момент ухода.",
            "Full shift earns +1 trust and XP. Pay is calculated at exit.",
          )}{" "}
          {clone &&
            t(
              "До обеда можно вернуть порцию и плату за жильё. При уходе клон перейдёт на ручное управление.",
              "Before lunch the ration and lodging fee are returned. Exiting switches to manual mode.",
            )}
        </div>
      </div>
    </details>
  );
}
