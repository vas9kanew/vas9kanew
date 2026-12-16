import React from "react";
import { plants, type Job } from "../shared/delivery.js";
import { cargo, types, type Freight } from "../shared/freight.js";
import type { Player } from "../shared/layout.js";
import { districtName } from "../shared/travel.js";

export function Van({ progress }: { progress: number }) {
  return (
    <svg
      className="quay"
      viewBox="0 0 360 83"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path fill="#ffd59c" d="M0 0H360V83H0Z" />
      <circle cx="238" cy="22" r="16" fill="#fff1bb" />
      <path fill="#acaa83" d="M0 48Q60 -12 126 36T250 35T360 18V70H0" />
      {[0, 62, 113, 182, 271, 318].map((x, i) => (
        <g key={i} transform={`translate(${x},${22 + (i % 3) * 6})`}>
          <path fill={i % 2 ? "#ad6044" : "#e5a060"} d="M0 9l18-9 18 9v34H0Z" />
          <path stroke="#504844" strokeWidth="4" d="M-2 9L18 0l20 9" />
          <path stroke="#ffecb7" strokeWidth="6" d="M9 15v7m9-7v7m9-7v7" />
          <rect x="41" y="16" width="17" height="25" rx="8" fill="#397568" />
        </g>
      ))}
      <path fill="#315857" d="M0 54H360V83H0Z" />
      <path stroke="#f6cd93" strokeDasharray="12 9" d="M0 76H360" />
      <g
        transform={`translate(${6 + progress * 275},0)`}
        style={{ transition: "transform .5s linear" }}
      >
        <rect x="1" y="34" width="44" height="29" rx="4" fill="#ffbf50" />
        <path fill="#e46b42" d="M46 39h14l10 13v11H46Z" />
        <path fill="#fff2cb" d="M49 42h9l6 9H49ZM12 46h20v5H12Z" />
        {[14, 55].map((x) => (
          <circle
            key={x}
            cx={x}
            cy="64"
            r="5"
            strokeWidth="4"
            stroke="#202d37"
            fill="#f7d593"
          />
        ))}
      </g>
    </svg>
  );
}
export function Deliveries({
  p,
  ru,
  now,
  busy,
  send,
}: {
  p: Player;
  ru: boolean;
  now: number;
  busy: boolean;
  send: (c: Freight) => void;
}) {
  const t = (a: string, b: string) => (ru ? a : b),
    l = ru ? 0 : 1,
    d = p.depot?.routes,
    r = p.haul,
    last = p.deliveryReceipt,
    m = p.member;
  const title = (job: Job) => (
    <>
      <small>
        №{job.id} · {cargo[job.goods].name[l]} × {job.qty}
      </small>
      <h3>{plants[job.goods][l]}</h3>
      <small>
        {t("Причал", "Quay")} {job.hub} → {districtName(job.road, ru)}{" "}
        {job.road}
      </small>
    </>
  );
  const canSend =
    !p.repair?.clone &&
    m?.trainedAt &&
    m.trainedAt <= now &&
    !m.duty &&
    !m.auto;
  const courier = (clone: boolean) => (clone ? m?.name : t("Вы", "You"));
  return (
    <>
      {r && (
        <article className="haul">
          {title(r)}
          <progress
            max={r.end - r.start}
            value={Math.min(r.end, now) - r.start}
          />
          <div>
            <b>
              {courier(r.clone)} · +{r.fee} 🪙
            </b>
            <b>
              {now >= r.end
                ? t("Приёмка", "Receiving")
                : Math.ceil((r.end - now) / 1000) + t(" с", " s")}
            </b>
          </div>
          <small>
            {t(
              "Приёмка и оплата автоматические, даже если вы выйдете.",
              "Automatic handoff and payment, even offline.",
            )}
          </small>
        </article>
      )}
      {!r && last && (
        <div className="invoice">
          <b>
            {t("Доставлено", "Delivered")} №{last.id} · +{last.fee} 🪙
          </b>
          <small>
            {courier(last.clone)} → {plants[last.goods][l]} · × {last.qty}
          </small>
        </div>
      )}
      {!r && !p.production && d && (
        <>
          {d.jobs.length ? (
            <>
              <small>
                {t(
                  "Один рейс на команду. Герой занят до приёмки. Клон может ехать вместо вас.",
                  "One trip per team. You are busy until arrival unless you send your clone.",
                )}
              </small>
              {d.jobs.map((j) => (
                <article key={j.id}>
                  {title(j)}
                  <p>
                    <b>
                      {j.seconds}
                      {t(" с", " s")}　+{j.fee} 🪙
                    </b>
                  </p>
                  <div className="haulers">
                    <button
                      disabled={busy}
                      onClick={() =>
                        send({
                          type: "freight",
                          action: "dispatch",
                          id: j.id,
                          clone: false,
                        })
                      }
                    >
                      {t("Везти лично", "Drive")}
                    </button>
                    {canSend ? (
                      <button
                        disabled={busy}
                        onClick={() =>
                          send({
                            type: "freight",
                            action: "dispatch",
                            id: j.id,
                            clone: true,
                          })
                        }
                      >
                        {t("Поручить клону", "Send clone")}
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
              <small>
                {m?.auto
                  ? t(
                      "В авторежиме клон ищет рейс перед сменой.",
                      "Auto checks routes before a shift.",
                    )
                  : !canSend
                    ? t(
                        "Поручить рейс можно свободному обученному клону.",
                        "Train a free clone to delegate a trip.",
                      )
                    : ""}
              </small>
            </>
          ) : (
            <p>
              {t(
                "Свободных заказов нет. Продайте партию кооперативу или обновите доску кнопкой ↻.",
                "No open jobs. Sell a shipment to the co-op or refresh with ↻.",
              )}
            </p>
          )}
        </>
      )}
      {d && (
        <div className="invoice">
          <b>{t("На предприятиях · ящики", "Plant stock · crates")}</b>
          {types.map((g) => (
            <div key={g}>
              {plants[g][l]}
              <b>{d.received[g]}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
