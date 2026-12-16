import React, { useRef, useState, useEffect } from "react";
import type { Intent, Player } from "../shared/layout.js";
import { by, roadNumber } from "../shared/street.js";
import {
  carPrice,
  stop,
  parking,
  homeRoad,
  modes,
  quoteTrip,
  line,
  districtName,
  type Mode,
} from "../shared/travel.js";
import { wallet } from "../shared/market.js";
import "./transit.css";

function RouteArt({
  from,
  to,
  progress = 0,
}: {
  from: number;
  to: number;
  progress?: number;
}) {
  const path =
    "M-8 107H64 Q110 107 110 76 T158 45 H195 Q236 45 236 74 T280 103 H368";
  const points = [
    [48, 107],
    [173, 45],
    [307, 103],
  ];
  const route = useRef<SVGPathElement>(null);
  const start = [56, 202, 357][(from - 1) % 3],
    end = [56, 202, 357][(to - 1) % 3];
  const pos = route.current?.getPointAtLength(start + (end - start) * progress);
  return (
    <svg viewBox="0 0 360 148" className="route-art" aria-hidden="true">
      <rect width="360" height="148" fill="#c8dda9" />
      <path fill="#8fbca2" d="M0 0H215L193 27Q108 81 38 61L0 44Z" />
      <path fill="#73b8c9" d="M277 -5Q233 44 300 68T289 159H366V-5Z" />
      <path
        stroke="#d3eee3"
        strokeWidth="2"
        d="M329 22h20m-40 8h15m0 10h9m-53-22h12m51 110h13"
      />
      <path
        d="M73 -3V151M-6 79H364M178 67V154M225 8H370"
        stroke="#f9edc7"
        strokeWidth="7"
      />
      {[16, 46, 78, 120, 155, 193, 233, 267, 306, 339].map((x, i) => (
        <g
          key={x}
          transform={`translate(${x} ${[27, 50, 24, 129, 111, 104, 129, 57, 30, 54][i]})`}
        >
          {i % 3 === 1 || i === 5 ? (
            <>
              <rect width="25" height="21" x="-12" y="-10" fill="#ffe8b4" />
              <path d="M-16 -4L0 -16L16 -4Z" fill="#b76445" />
              <path d="M-4 11V1H4V11" fill="#37685e" />
            </>
          ) : (
            <>
              <circle r="12" fill="#649965" />
              <circle cx="-5" cy="-4" r="8" fill="#87b85e" />
              <circle cx="10" cy="7" r="6" fill="#438760" />
            </>
          )}
        </g>
      ))}
      <path ref={route} d={path} stroke="#fff3d5" strokeWidth="19" />
      <path d={path} stroke="#cb7a42" strokeWidth="7" />
      <path d={path} stroke="white" strokeWidth="1.5" strokeDasharray="5 7" />
      {points.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="9"
          fill={i === (to - 1) % 3 ? "#e5823f" : "#235e52"}
          stroke="#fff8df"
          strokeWidth="4"
        />
      ))}
      <g
        transform={`translate(${pos?.x ?? points[(from - 1) % 3][0]} ${pos?.y ?? points[(from - 1) % 3][1]})`}
      >
        <path
          d="M0 0Q-24 -25 0 -30Q24 -25 0 0"
          fill="#174d48"
          stroke="white"
          strokeWidth="2"
        />
        <circle cy="-19" r="5" fill="#ffd887" />
      </g>
    </svg>
  );
}
export function Transit({
  p,
  send,
  now,
  ru,
  disabled,
}: {
  p: Player;
  send: (i: Intent) => void;
  now: number;
  ru: boolean;
  disabled: boolean;
}) {
  const t = (r: string, e: string) => (ru ? r : e);
  const dialog = useRef<HTMLDialogElement>(null);
  const from = roadNumber(p),
    roads = line(p),
    home = homeRoad(p);
  const [dest, pick] = useState(
    from === home ? roads.find((r) => r !== from)! : home,
  );
  const [mode, setMode] = useState<Mode>("bus");
  const [confirm, buy] = useState(false);
  const [approach, coming] = useState<number>();
  const trip = p.trip && p.trip.end > now ? p.trip : undefined;
  const target =
    roads.includes(dest) && dest !== from
      ? dest
      : roads.find((r) => r !== from)!;
  const point = mode === "bus" ? stop : parking;
  const price = quoteTrip(from, target, mode);
  const name = (r: number) => districtName(r, ru) + " · " + r;
  const labels = {
    walk: t("Пешком", "Walk"),
    bus: t("Автобус", "Bus"),
    car: t("Авто", "Car"),
  };
  const needWalk = mode !== "walk" && !by(p, point);
  const needCar = mode === "car" && !p.car;
  const parked = mode === "car" && p.car && p.car !== from;
  const amount = needCar ? carPrice : price.fare;
  useEffect(() => {
    if (approach !== undefined && !disabled && by(p, approach)) {
      coming(undefined);
      dialog.current?.showModal();
    }
  }, [approach, disabled, p]);
  useEffect(() => {
    if (p.car) buy(false);
  }, [p.car]);
  if (trip)
    return (
      <div className="route-live">
        <b>
          {labels[trip.mode]} · {name(trip.to)}
        </b>
        <RouteArt
          from={trip.from}
          to={trip.to}
          progress={Math.max(0, (now - trip.start) / (trip.end - trip.start))}
        />
        <div>
          {name(trip.from)} → {name(trip.to)}{" "}
          <strong>
            {Math.ceil((trip.end - now) / 1000)} {t("с", "s")}
          </strong>
        </div>
      </div>
    );
  return (
    <>
      <button
        className="open-map"
        onClick={() => {
          buy(false);
          dialog.current?.showModal();
        }}
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 5L9 3L15 6L21 4V19L15 21L9 18L3 20ZM9 3V18M15 6V21" />
        </svg>
        {t("Карта", "Map")}
      </button>
      <dialog
        className="route-card"
        ref={dialog}
        aria-label={t("Карта района", "District map")}
      >
        <div className="route-title">
          <button className="close" onClick={() => dialog.current?.close()}>
            ×
          </button>
          <small>
            {t("МАРШРУТ", "LINE")} 01　·　{wallet(p)} ●
          </small>
          <h2>{t("Карта района", "District map")}</h2>
        </div>
        <RouteArt from={from} to={target} />
        <div className="route-fields">
          <b>
            {t("Откуда", "From")} · {name(from)}
          </b>
          <div className="stops">
            {roads
              .filter((r) => r !== from)
              .map((r) => (
                <button
                  key={r}
                  aria-pressed={target === r}
                  onClick={() => pick(r)}
                >
                  {name(r)}
                  {r === home ? " ⌂" : ""}
                </button>
              ))}
          </div>
          <div className="ways">
            {modes.map((m) => {
              const q = quoteTrip(from, target, m);
              return (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m);
                    buy(false);
                  }}
                >
                  {labels[m]}
                  <span>
                    {q.seconds} {t("с", "s")} · {q.fare} ●
                  </span>
                </button>
              );
            })}
          </div>
          <p>
            {mode === "walk"
              ? t(
                  "Бесплатно. Прибытие у перехода.",
                  "Free. Arrive at the crossing.",
                )
              : mode === "bus"
                ? t(
                    "Билет в одну сторону. Посадка на остановке.",
                    "Single fare. Board at the bus stop.",
                  )
                : p.car
                  ? t("Машина на парковке · ", "Parked at ") + name(p.car)
                  : t(
                      "Первая машина стоит 65 монет. Покупка на парковке.",
                      "Your first car costs 65 coins. Buy it at the car park.",
                    )}
          </p>
          <button
            className="depart"
            disabled={disabled || !!parked || wallet(p) < amount}
            onClick={() => {
              if (needWalk) {
                coming(point);
                dialog.current?.close();
                send({ type: "walk", x: point, z: -4 });
                return;
              }
              if (needCar) {
                if (!confirm) return buy(true);
                send({ type: "buyCar" });
                return;
              }
              dialog.current?.close();
              send({ type: "travel", road: target, mode });
            }}
          >
            {parked
              ? t("Вернись к машине", "Return to your car")
              : wallet(p) < amount
                ? t("Не хватает монет", "Not enough coins")
                : needWalk
                  ? mode === "bus"
                    ? t("К остановке →", "Walk to stop →")
                    : t("На парковку →", "Walk to car park →")
                  : needCar
                    ? (confirm
                        ? t("Подтвердить", "Confirm")
                        : t("Купить авто", "Buy car")) +
                      " · " +
                      carPrice +
                      " ●"
                    : mode === "walk"
                      ? t("Идти пешком →", "Walk →")
                      : t("Ехать · ", "Depart · ") + price.fare + " ●"}
          </button>
        </div>
      </dialog>
    </>
  );
}
