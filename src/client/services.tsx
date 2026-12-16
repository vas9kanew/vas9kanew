import React, { useState } from "react";
import type { Player, Intent } from "../shared/layout.js";
import {
  taskFor,
  canDelegate,
  secondsFor,
  type Ticket,
} from "../shared/services.js";
import { roadNumber } from "../shared/street.js";
import { districtName } from "../shared/travel.js";
import "./services.css";

function House({ working }: { working: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 136 98" className="service-house">
      <circle cx="78" cy="48" r="44" fill="#31766d" />
      <path d="M15 88Q74 75 133 88Q77 99 15 88" fill="#113f3c" />
      <path d="M46 42H118V87H46Z" fill="#e5a65e" />
      <path d="M69 42H125L110 13H51Z" fill="#c46242" />
      <path d="M24 43V87H78V43L51 15Z" fill="#ffdfab" />
      <path
        d="M16 45L51 10L84 45"
        stroke="#fa9664"
        fill="none"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <path d="M40 87V63A11 11 0 0 1 62 63V87" fill="#945139" />
      <circle cx="56" cy="72" r="2" fill="#ffd884" />
      <circle cx="51" cy="37" r="9" fill="#236056" />
      <path d="M51 29V45M43 37H59" stroke="#ffdb8c" strokeWidth="2" />
      <path d="M87 50H100V66H87ZM105 50H118V66H105Z" fill="#ffe798" />
      <path d="M12 89V64" stroke="#dfa363" strokeWidth="5" />
      <path d="M12 40Q34 78 12 78Q-9 78 12 40" fill="#8cc784" />
      <g className={working ? "fixing" : ""} transform="translate(89 55)">
        <circle cx="21" cy="21" r="21" fill="#ffcc73" />
        <path
          d="M12 31L22 21A9 9 0 0 1 31 9L25 15L28 18L34 12A9 9 0 0 1 24 24L15 34Z"
          fill="#154f48"
          stroke="#154f48"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}
export function Services({
  p,
  ru,
  now,
  busy,
  send,
  housing,
}: {
  housing: () => void;
  p: Player;
  ru: boolean;
  now: number;
  busy: boolean;
  send: (c: Intent) => void;
}) {
  const [id, select] = useState(0);
  const [report, remember] = useState(p.services);
  React.useEffect(() => {
    if (p.services) remember(p.services);
  }, [p.services]);
  const t = (r: string, e: string) => (ru ? r : e),
    lang = ru ? "ru" : "en",
    b = p.services ?? (report?.road === roadNumber(p) ? report : undefined),
    r = p.repair,
    last = p.repairReceipt;
  const name = (j: Ticket) =>
    j.site
      ? t("Дом ", "Building ") + j.site
      : t("Стартовый дом", "Starter block");
  const line = (j: Ticket) => name(j) + " · №" + j.id;
  const job = b?.jobs.find((j) => j.id === id) ?? b?.jobs[0];
  const [next, chosen] = [r ?? job, job && taskFor(job.id)];
  const left = r ? Math.max(0, Math.ceil((r.end - now) / 1000)) : 0;
  return (
    <div className="hiring-scroll service-list">
      <div className="service-banner">
        <div>
          <small>
            {districtName(roadNumber(p), ru)} ·{" "}
            {t("Фонд ремонта", "Repair fund")}
          </small>
          <strong>{b?.fund ?? "…"} 🪙</strong>
          <span>
            {t("Свободно", "Open")} · {b?.available ?? "–"}
          </span>
          <span>
            {t("В работе", "Ongoing")} · {b?.active ?? "–"}
            {b?.reserved ? "  /  " + b.reserved + " 🪙" : ""}
          </span>
        </div>
        <House working={!!r} />
      </div>
      {r ? (
        <section className="repair-active">
          <small>
            {r.clone ? p.member?.name : t("Вы", "You")} ·{" "}
            {districtName(r.road, ru)} · {line(r)}
          </small>
          <strong>{taskFor(r.id)[lang]}</strong>
          <progress max={r.end - r.start} value={Math.max(0, now - r.start)} />
          <b>
            {left ? left + t(" с", " s") : t("Приёмка…", "Checking…")} · +
            {r.wage} 🪙
          </b>
          <p>
            {t(
              "Оплата поступит автоматически, даже если выйти из игры.",
              "Payment arrives automatically, even offline.",
            )}
          </p>
        </section>
      ) : (
        <>
          {last && (
            <div className="repair-paid" role="status">
              <b>
                {t("Получено", "Received")} +{last.wage} 🪙
              </b>{" "}
              · {last.clone ? p.member?.name : t("Вы", "You")}
              <small>
                {taskFor(last.id)[lang]} · {districtName(last.road, ru)} ·{" "}
                {line(last)}
              </small>
            </div>
          )}
          {b?.error && (
            <p role="alert">
              {t(
                "Заказ или исполнитель уже занят. Список обновлён.",
                "Job or worker unavailable. List refreshed.",
              )}
            </p>
          )}
          {job && chosen && (
            <section className="repair-pick">
              <small>
                {line(job)} · {chosen.detail[ru ? 0 : 1]}
              </small>
              <strong>{chosen[lang]}</strong>
              <div className="repair-terms">
                <b>+{job.wage} 🪙</b>
                <span>
                  {secondsFor(job.wage)} {t("секунд", "seconds")}
                </span>
              </div>
              <div className="repair-actions">
                <button
                  disabled={busy}
                  onClick={() =>
                    send({ type: "repair", id: job.id, clone: false })
                  }
                >
                  {t("Взять заказ", "Take job")}
                </button>
                {p.member && (
                  <button
                    disabled={busy || !canDelegate(p, now)}
                    onClick={() =>
                      send({ type: "repair", id: job.id, clone: true })
                    }
                  >
                    {t("Поручить клону", "Send clone")}
                  </button>
                )}
              </div>
              {p.member && !canDelegate(p, now) && (
                <p>
                  {t(
                    "Нужен свободный обученный клон в ручном режиме в родном квартале.",
                    "A trained, idle clone in manual mode is needed in your home district.",
                  )}
                </p>
              )}
            </section>
          )}
        </>
      )}
      {!b ? (
        <p>{t("Проверяем квитанции…", "Checking bills…")}</p>
      ) : !next ? (
        <div className="repair-empty">
          <strong>
            {b.active
              ? t("Все заказы заняты", "All jobs assigned")
              : t("Свободных заказов нет", "No open jobs")}
          </strong>
          <p>
            {t(
              "Новый заказ появится после оплаты жилья. В «Жизни квартала» можно предложить жителю свободную студию.",
              "A housing payment creates the next job. Suggest an available studio in District life.",
            )}
          </p>
          <button disabled={busy} onClick={housing}>
            {t("Перейти к жилью →", "Open housing →")}
          </button>
        </div>
      ) : null}
      {!r && b && b.jobs.length > 1 && (
        <>
          <h3>{t("Очередь заявок", "Job queue")}</h3>
          {b.jobs.map((j) => (
            <button
              key={j.id}
              className="repair-entry"
              aria-pressed={job?.id === j.id}
              onClick={(e) => {
                select(j.id);
                e.currentTarget.closest(".service-list")?.scrollTo({ top: 0 });
              }}
            >
              <span>
                {taskFor(j.id)[lang]}
                <small>{line(j)}</small>
              </span>
              <b>+{j.wage} 🪙</b>
            </button>
          ))}
        </>
      )}
      {b?.last && (
        <p>
          {t("Последний ремонт", "Last repair")} · {line(b.last)} ·{" "}
          {taskFor(b.last.id)[lang]} ✓
        </p>
      )}
      <p>
        {t(
          "В фонд поступает только плата за услуги. Одна квитанция оплачивает один заказ в этом квартале.",
          "Utility charges fund repairs. Each paid bill funds one job in this district.",
        )}
      </p>
    </div>
  );
}
