import React, { useState } from "react";
import {
  dayPass,
  commuteCost,
  minimumCash,
  quarters,
  studioPrice,
  foodReserve,
  type Outcome,
  type Rental,
} from "../shared/lodging.js";
import { districtName } from "../shared/travel.js";
import { hostel, type TeamCommand } from "../shared/team.js";
import type { Register } from "../shared/residents.js";
import type { Player } from "../shared/layout.js";
import { wallet } from "../shared/market.js";
import { housing } from "../shared/housing.js";
import "./lodging.css";

const left = (until: number, now: number) => {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
export function address(r: Rental | undefined, room: number, ru: boolean) {
  return r
    ? (ru ? "Дом " : "House ") +
        r.site +
        " · " +
        (ru ? "под. " : "ent. ") +
        r.section +
        " · №" +
        (100 * r.floor + 1)
    : (ru ? "Общежитие" : "Dorm") + " · №" + (room + 100);
}
function HomeArt({ flat }: { flat: boolean }) {
  return (
    <svg className="home-art" viewBox="0 0 104 80" aria-hidden="true">
      <circle cx="58" cy="40" r="36" fill="#ffda88" />
      <path d="M0 67q16-38 44-9T99 47V70H0Z" fill="#77ab80" />
      <path d="M15 70V26H63V70" fill="#db894d" />
      <path d="M15 26H48V70H15Z" fill="#ffe5b9" />
      <path d="M10 28L20 14H54L65 28Z" fill="#bb5d3e" />
      <path d="M10 28L20 14H38L49 28Z" fill="#e67d4c" />
      {[0, 1].map((y) =>
        [0, 1, 2].map((x) => (
          <g
            key={x + 4 * y}
            transform={`translate(${21 + 15 * x} ${32 + 13 * y})`}
          >
            <rect
              width="8"
              height="9"
              rx="1"
              fill={flat && x === 1 && y === 0 ? "#ffba3b" : "#396563"}
            />
            <path d="M-1 9h10" stroke="#b26f49" strokeWidth="2" />
          </g>
        )),
      )}
      <path d="M29 70V57H40V70" fill="#7d4736" />
      <path d="M47 69H94V40H47Z" fill="#f6b481" />
      <path d="M47 69H78V40H47Z" fill="#fff1d4" />
      <path d="M43 42L61 27H82L96 42Z" fill="#437677" />
      <path d="M43 42L61 27L80 42Z" fill="#629d92" />
      <rect
        x="57"
        y="49"
        width="11"
        height="13"
        rx="2"
        fill={flat ? "#226661" : "#f8b343"}
      />
      <path d="M10 66V45M91 70V40" stroke="#794738" strokeWidth="3" />
      <ellipse cx="91" cy="40" rx="10" ry="18" fill="#387661" />
      <ellipse cx="10" cy="52" rx="8" ry="14" fill="#5d9872" />
      <path
        d="M4 70H99"
        stroke="#e4bd84"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function HousingBoard({
  ru,
  now,
  road,
  all,
  rows,
  vacant,
  selected,
  select,
  busy,
  offer,
  outcome,
}: {
  ru: boolean;
  now: number;
  road: number;
  all: { name: [string, string] }[];
  rows: Register[];
  vacant?: number;
  selected: number;
  select: (i: number) => void;
  busy: boolean;
  offer: (room: number) => void;
  outcome?: Outcome;
}) {
  const t = (r: string, e: string) => (ru ? r : e);
  const [asked, ask] = useState<number>();
  const row = rows.find((r) => r.room === selected + 1 && r.home === road);
  if (!row) return <p>{t("Обновите список ↻", "Refresh the list ↻")}</p>;
  const r = row.rental,
    fare = commuteCost(road, row.work),
    count = rows.filter((n) => n.rental).length;
  const need = minimumCash(road, row.work),
    name = all[selected].name[ru ? 0 : 1];
  const feedback = {
    moved: t("Договор оформлен", "Lease signed"),
    occupied: t("Уже заселён", "Already housed"),
    budget: t("Нужен запас монет", "More savings needed"),
    full: t(
      "Свободных студий в квартале нет",
      "No vacant studios in this district",
    ),
  };
  return (
    <section className="lease-board">
      <div className="rent-top">
        <div>
          <small>{t("Снимают студию", "Studio tenants")}</small>
          <strong>
            {count} {t("из", "of")} {rows.length}
          </strong>
          {t("Свободно студий", "Open studios")} · {vacant ?? "—"}
        </div>
        <HomeArt flat={!!r} />
      </div>
      <div className="tenants">
        {all.map((a, i) => (
          <button
            key={i}
            aria-pressed={selected === i}
            disabled={busy}
            onClick={() => {
              select(i);
              ask(undefined);
            }}
          >
            <i data-flat={!!rows.find((c) => c.room === i + 1)?.rental} />
            {a.name[ru ? 0 : 1]}
          </button>
        ))}
      </div>
      <article>
        <h2>
          {name}
          <b>{row.cash} 🪙</b>
        </h2>
        <strong>{address(r, row.room, ru)}</strong>
        <div className="fare22">
          <span>
            {t("До работы", "Work")} · {districtName(row.work, ru)}
          </span>
          <b>
            {fare ? t("Автобус", "Bus") + " −" + fare : t("Пешком", "Walk")}
          </b>
        </div>
        <p>
          {fare
            ? t("Проезд туда и обратно за смену", "Round trip per shift")
            : row.work !== road
              ? t(
                  "Иду пешком, чтобы хватило на еду. Для переезда оставлю запас на автобус.",
                  "Walking to afford food. Keeping a bus fare for the move.",
                )
              : t("Работа в своём квартале", "Works in this district")}
        </p>
        <div className="options22">
          <section data-live={!r}>
            {t("Общежитие", "Dorm")}
            <b>{hostel} 🪙</b>
            {t("за смену", "per shift")}
          </section>
          <section data-live={!!r}>
            {t("Студия", "Studio")}
            <b>{studioPrice.total} 🪙</b>
            {t("за сутки", "per day")}
          </section>
        </div>
        <p>
          {t("Аренда", "Rent")} {studioPrice.rent} + {t("услуги", "utilities")}{" "}
          {studioPrice.utilities} · {t("запас на еду", "food reserve")}{" "}
          {foodReserve}
        </p>
        {r ? (
          <>
            <b>
              {r.until > now
                ? t("До продления", "Renewal in") + " · " + left(r.until, now)
                : t("Обновите отчёт ↻", "Refresh report ↻")}
            </b>
            <p>
              {t(
                "Если денег на продление не хватит или дом снимут с аренды, житель вернётся в общежитие.",
                "If savings run low or the building is delisted, the resident returns to the dorm.",
              )}
            </p>
          </>
        ) : (
          <>
            <button
              className="suggest22"
              disabled={busy || row.cash < need || vacant === 0}
              onClick={() => {
                ask(selected);
                offer(row.room);
              }}
            >
              {vacant === 0
                ? t("Нет свободных студий", "No studios available")
                : row.cash < need
                  ? t("Нужно ещё ", "Needs ") + (need - row.cash) + " 🪙"
                  : t("Предложить студию", "Suggest a studio")}
            </button>
            <p>
              {t(
                "Житель платит сам. После смены он также ищет жильё без подсказки.",
                "The resident pays from savings and also looks for housing after work.",
              )}
            </p>
          </>
        )}
        {asked === selected && outcome && (
          <b role="status">{feedback[outcome]}</b>
        )}
      </article>
    </section>
  );
}

export function PersonalBed({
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
  send: (c: TeamCommand) => void;
}) {
  const t = (r: string, e: string) => (ru ? r : e);
  const m = p.member!,
    q = quarters(p, now),
    active = q.pass > now,
    beds = housing(p).beds;
  const [confirm, set] = useState(false);
  const locked =
    p.repair?.clone || m.duty || p.haul?.clone || p.production?.clone;
  const room = m.duty ? m.duty.room : q.room;
  return (
    <details className="personal22">
      <summary>
        {t("Жильё", "Housing")} ·{" "}
        {room !== undefined
          ? t("Спальня", "Bedroom") + " №" + room
          : t("Общежитие", "Dorm") + " К-" + p.unit}
      </summary>
      <p>
        {t("Место закреплено за", "Assigned to")} {m.name} ·{" "}
        {room !== undefined
          ? t("без доплаты", "free")
          : active
            ? t("Оплачено ещё ", "Paid for ") + left(q.pass, now)
            : hostel + t(" монеты за смену", " coins per shift")}
      </p>
      {locked ? (
        <p>
          {t(
            "Сменить жильё можно после работы.",
            "Change accommodation after work.",
          )}
        </p>
      ) : active ? (
        <p>
          {t(
            "После окончания вернётся обычный тариф. Автопродления нет.",
            "The regular rate resumes when the pass expires. No auto-renewal.",
          )}
        </p>
      ) : (
        <>
          <p>
            {beds < 2
              ? t(
                  "Для проживания дома нужна вторая спальня с кроватью.",
                  "A second furnished bedroom is needed at home.",
                )
              : t(
                  "Вторая спальня доступна бесплатно.",
                  "A spare bedroom is available for free.",
                )}
          </p>
          {beds >= 2 && (
            <button
              disabled={busy}
              onClick={() => {
                set(false);
                send({
                  type: "team",
                  action: "lodge",
                  choice: room !== undefined ? "dorm" : "home",
                });
              }}
            >
              {room !== undefined
                ? t("Выбрать общежитие", "Use dorm")
                : t("Заселить дома", "Move home")}
            </button>
          )}
          {room === undefined && (
            <>
              <p>
                {t(
                  "Сутки в общежитии покрывают все смены в лавке и на кухне. При трёх сменах экономия 3 монеты.",
                  "A day pass covers all shop and kitchen shifts. Save 3 coins on three shifts.",
                )}
              </p>
              <button
                disabled={busy || !beds || wallet(p) < dayPass}
                onClick={() => {
                  if (confirm)
                    send({ type: "team", action: "lodge", choice: "pass" });
                  set(!confirm);
                }}
              >
                {confirm
                  ? t("Подтвердить", "Confirm")
                  : t("Оплатить сутки", "Buy day pass")}{" "}
                · {dayPass} 🪙
              </button>
              {confirm && (
                <button onClick={() => set(false)}>
                  {t("Отмена", "Cancel")}
                </button>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
