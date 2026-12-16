import React from "react";
import { type Player } from "../shared/layout.js";
import {
  type Life,
  dayOf,
  caloriesPerDay,
  dayMinutes,
} from "../shared/life.js";
import {
  profile,
  milestones,
  rankPercent,
  rankLimit,
  habitXP,
  shiftXP,
  lessonXP,
  type Train,
} from "../shared/growth.js";
import "./journey.css";
export function Journey({
  player,
  ru,
  busy,
  modal,
  send,
}: {
  player: Player & { life: Life };
  ru: boolean;
  busy: boolean;
  modal: React.RefObject<HTMLDialogElement | null>;
  send: (a: Train) => void;
}) {
  const { xp, level, next, free, spent } = profile(player);
  const { growth: g, at } = player.life;
  const d = g?.today?.day === dayOf(at) ? g.today : undefined;
  const mins = dayMinutes - (Math.floor(at / 1000) % dayMinutes);
  const habits = [
    [
      ru ? "Съешь два разных блюда" : "Eat two different dishes",
      d?.dishes.length ?? 0,
      2,
    ],
    [
      ru ? "Проснись после сна в кровати" : "Wake up after sleeping in bed",
      Number(!!d?.rest),
      1,
    ],
    [
      ru
        ? "Надень новый образ с бонусом настроения"
        : "Change into a mood-boosting outfit",
      Number(!!d?.style),
      1,
    ],
  ] as const;
  const base = milestones[level - 1];
  return (
    <dialog className="hero-path" ref={modal} aria-labelledby="path-title">
      <section className="vista">
        <svg
          viewBox="0 0 400 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <circle cx="298" cy="54" r="29" fill="#ffedb2" />
          <path
            fill="#7da99a"
            d="M0 94 Q90 16 210 80 Q265 44 300 86 Q350 40 400 56 V160H0Z"
          />
          <path
            fill="#53897b"
            d="M0 70 Q145 29 246 100 Q351 66 400 86 V160H0Z"
          />
          <path
            fill="#30675b"
            d="M0 90 Q120 50 290 106 Q360 112 400 92 V160H0Z"
          />
          <path d="M304 102v-20l14-12 14 12v20" fill="#ffc483" />
          <path d="M299 84l19-18 19 18h-7l-12-11-12 11" fill="#9a5639" />
          <path d="M315 102V90h6v12" fill="#8d5040" />
          {[247, 263, 353, 379].map((x, i) => (
            <path
              key={x}
              fill="#28584f"
              transform={`translate(${x} 108) scale(${i % 2 ? 1.4 : 1})`}
              d="M0 -38L-11 -15H-7L-15 0H15L7 -15H11Z"
            />
          ))}
          <path
            d="M318 101Q240 108 298 120T273 160H340Q395 134 312 117T323 101"
            fill="#ffda91"
          />
        </svg>
        <button
          className="close"
          aria-label={ru ? "Закрыть" : "Close"}
          onClick={() => modal.current?.close()}
        >
          ×
        </button>
        <small>
          {ru ? "УРОВЕНЬ" : "LEVEL"} {level}　✦
        </small>
        <h2 id="path-title">{ru ? "Свой путь" : "My journey"}</h2>
        <strong>
          {xp}
          {next ? " / " + next : ""} XP
        </strong>
        <div className="xp">
          <i
            style={{
              width: (next ? (100 * (xp - base)) / (next - base) : 100) + "%",
            }}
          />
        </div>
      </section>
      <div className="path-body">
        <h3>
          {ru ? "Таланты" : "Talents"}
          <span aria-live="polite">
            {ru ? "Очки" : "Points"} · {free}
          </span>
        </h3>
        {(["energy", "food"] as const).map((talent) => {
          const rank = g?.[talent] ?? 0;
          const energy = talent === "energy";
          const title = energy
            ? ru
              ? "Выносливость"
              : "Stamina"
            : ru
              ? "Экономный обмен"
              : "Metabolism";
          return (
            <div className="perk" key={talent}>
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle
                  r="20"
                  cx="20"
                  cy="20"
                  fill={energy ? "#ffe2a4" : "#cfe4ce"}
                />
                <path
                  fill={energy ? "#b86727" : "#277360"}
                  d={
                    energy
                      ? "M23 6L9 23H18L16 34L31 16H22Z"
                      : "M9 28Q5 10 31 9Q32 32 13 30L25 16Z"
                  }
                />
              </svg>
              <div>
                <b>{title}</b>{" "}
                <em>
                  {rank}/{rankLimit}
                </em>
                <br />
                {energy
                  ? ru
                    ? "Расход энергии"
                    : "Energy use"
                  : ru
                    ? "Расход калорий"
                    : "Calorie use"}{" "}
                {rank ? "−" : ""}
                {rank * rankPercent}%
              </div>
              <button
                aria-label={title + " +"}
                disabled={busy || !free || rank >= rankLimit}
                onClick={() => send({ type: "train", talent })}
              >
                +
              </button>
            </div>
          );
        })}
        <p>
          {ru
            ? "За уровень даётся одно очко. Каждый ранг снижает расход на"
            : "One point per level. Each rank reduces usage by"}{" "}
          {rankPercent}%. {ru ? "Сейчас" : "Now"} {caloriesPerDay(player.life)}{" "}
          {ru ? "ккал/сутки" : "kcal/day"}.
        </p>
        {spent > 0 && (
          <button
            className="refund"
            disabled={busy}
            onClick={() => send({ type: "train", talent: "reset" })}
          >
            {ru ? "Вернуть все очки бесплатно" : "Refund all points for free"}
          </button>
        )}
        {player.shift && (
          <p>
            {ru
              ? "Таланты можно менять после смены."
              : "Change talents after work."}
          </p>
        )}
        <h3>
          {ru ? "Привычки дня" : "Daily habits"}
          <span>
            {ru ? "Ещё" : "Left"} {Math.floor(mins / 60)}:
            {String(mins % 60).padStart(2, "0")}
          </span>
        </h3>
        {habits.map(([label, n, max]) => (
          <div className="habit" key={label} data-done={n === max}>
            <b>{n === max ? "✓" : n + "/" + max}</b>
            {label}
            <strong>+{habitXP} XP</strong>
          </div>
        ))}
        <p>
          {ru
            ? `Каждая привычка приносит опыт раз в игровой день. Задание обучения +${lessonXP} XP, оплаченная смена +${shiftXP} XP.`
            : `Each habit earns XP once per game day. Tutorial task +${lessonXP} XP, paid shift +${shiftXP} XP.`}
        </p>
      </div>
    </dialog>
  );
}
