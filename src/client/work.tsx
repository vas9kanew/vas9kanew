import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ReleasePanel, Result } from "./relief.js";
import { standing } from "../shared/relief.js";
import { roadNumber } from "../shared/street.js";
import { roles, roleIds } from "../shared/work.js";
import { wallet } from "../shared/market.js";
import type { Player, Intent } from "../shared/layout.js";
import "./work.css";
type Props = {
  p: Player;
  now: number;
  ru: boolean;
  disabled: boolean;
  send: (c: Intent) => void;
};
export function OnDuty({ p, now, ru, disabled, send }: Props) {
  const s = p.shift!,
    left = Math.max(0, Math.ceil((s.ends - now) / 1000)),
    tried = useRef(false);
  const finish = () => send({ type: "finishShift", id: s.id });
  useEffect(() => {
    if (!left && !disabled && !tried.current) {
      tried.current = true;
      finish();
    }
  }, [left, disabled]);
  const t = (a: string, b: string) => (ru ? a : b);
  return (
    <section className="landing street">
      <div className="hall-panel duty">
        <strong>
          {roles[s.role][ru ? "ru" : "en"]} · +{s.wage} 🪙
        </strong>
        {s.journey && (
          <span>
            {t("Проезд", "Fare")} −{s.journey.fare} · {t("На руки", "Net")} +
            {s.wage - s.journey.fare} 🪙
          </span>
        )}
        <progress
          max={s.ends - s.started}
          value={Math.max(0, now - s.started)}
        />
        {left ? (
          <span>
            {s.role === "pack"
              ? t("Собираем заказы", "Packing orders")
              : t("Обслуживаем покупателей", "Checking out customers")}{" "}
            · {left} {t("с", "s")}
          </span>
        ) : (
          <button disabled={disabled} className="home" onClick={finish}>
            {t("Получить зарплату", "Collect pay")}
          </button>
        )}
        <ReleasePanel
          key={s.id}
          s={s}
          book={p.retailRecord}
          now={now}
          ru={ru}
          busy={disabled}
          failed={p.noCover}
          send={send}
        />
      </div>
    </section>
  );
}
export function Jobs({ p, now, ru, disabled, send }: Props) {
  const ref = useRef<HTMLDialogElement>(null),
    t = (a: string, b: string) => (ru ? a : b);
  const trust = standing(p.retailRecord, roadNumber(p));
  const b = p.board,
    xp = p.career?.experience ?? 0;
  const refresh = () => send({ type: "vacancies" });
  return (
    <>
      {p.retailRecord?.exit && now - p.retailRecord.exit.at < 15000 && (
        <Result book={p.retailRecord} ru={ru} />
      )}
      {p.career && now - p.career.paidAt < 12000 && (
        <div className="payslip" role="status">
          {t("Зарплата", "Pay")} +{p.career.last.wage} 🪙 ·{" "}
          {t("Торговля", "Retail")} +1{" "}
          {xp === roles.till.required &&
            t("· Открыт кассир", "· Cashier unlocked")}
        </div>
      )}
      <button
        className="jobs-open"
        disabled={disabled}
        onClick={() => {
          ref.current?.showModal();
          refresh();
        }}
      >
        {t("Работа в лавке", "Market jobs")} →
      </button>
      {createPortal(
        <dialog className="grocer jobs" ref={ref} aria-labelledby="jobs-title">
          <div className="grocer-head">
            <div>
              <small>{t("ЛАВКА", "MARKET")}</small>
              <h2 id="jobs-title">{t("Вакансии", "Jobs")}</h2>
            </div>
            <b>{wallet(p)} 🪙</b>
            <button
              aria-label={t("Закрыть вакансии", "Close jobs")}
              onClick={() => ref.current?.close()}
            >
              ×
            </button>
          </div>
          <div className="grocer-note">
            {t("На зарплаты", "Payroll")} · {b?.fund ?? "…"} 🪙
            <button disabled={disabled} onClick={refresh}>
              {t("Обновить", "Refresh")} ↻
            </button>
          </div>
          <div className="jobs-list">
            <strong>
              {t("Торговля", "Retail")} · {xp} XP
            </strong>
            <div>
              {t("Заработано за все смены", "Lifetime earnings")} ·{" "}
              {p.career?.earned ?? p.retailRecord?.partial ?? 0} 🪙
            </div>
            <p>
              {t("Доверие лавки", "Market trust")} · {trust.trust}
            </p>
            {b?.error && (
              <p role="alert">
                {b.error === "trust"
                  ? t("Восстановите доверие лавки", "Regain market trust")
                  : b.error === "busy"
                    ? t("Место уже заняли", "Position taken")
                    : b.error === "fund"
                      ? t("Бюджет исчерпан", "Budget depleted")
                      : t("Пока мало опыта", "More experience needed")}
              </p>
            )}
            {b &&
              roleIds.map((id) => {
                const job = roles[id],
                  name = job[ru ? "ru" : "en"],
                  locked = xp < job.required;
                const reason =
                  id === "till" && trust.recovery
                    ? t("До кассы полных смен: ", "Full shifts to unlock: ") +
                      trust.recovery
                    : locked
                      ? t("Нужно ", "Requires ") + job.required + " XP"
                      : !b.free[id]
                        ? t("Все места заняты", "Fully staffed")
                        : b.fund < job.wage
                          ? t("Нет бюджета", "No funding")
                          : "";
                return (
                  <article key={id}>
                    <div>
                      <strong>
                        {id === "pack" ? "📦" : "🧾"} {name}
                      </strong>
                      <b>+{job.wage} 🪙</b>
                    </div>
                    <p>
                      {job.seconds} {t("сек", "sec")} · +1 XP ·{" "}
                      {t("Свободно", "Open")} {b.free[id]}/{job.slots}
                    </p>
                    <button
                      disabled={disabled || !!reason}
                      onClick={() => send({ type: "startShift", role: id })}
                    >
                      {reason || t("Начать смену", "Start shift")}
                    </button>
                  </article>
                );
              })}
            <p>
              {t(
                "Пока идёт смена, герой остаётся у лавки. Если выйдешь из игры, получишь зарплату при возвращении после смены.",
                "Stay at the market during your shift. If you log out, you’ll be paid when you return after it ends.",
              )}
            </p>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
