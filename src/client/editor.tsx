import React, { useState } from "react";
import {
  studio,
  flat,
  count,
  colors,
  names,
  encode,
  order,
  shapes,
  profiles,
} from "../shared/flat.js";
export function Editor({
  lang,
  initial,
  apply,
  close,
}: {
  lang: "ru" | "en";
  initial: number;
  apply: (plan: number, index: number) => void;
  close: () => void;
}) {
  const [plan, set] = useState(initial === studio ? 0 : initial),
    [index, select] = useState(0);
  const ru = lang === "ru",
    cells = flat(plan),
    shape = Math.floor(plan / 720);
  const offset = shapes.length - profiles.length;
  const face = profiles[shape - offset];
  const peak = face ? Math.max(...face) : 0;
  const titles = ru
    ? [
        "Прямоугольники",
        "Эркер · 60°",
        "Крылья · 45°",
        "Фасад · 22,5°",
        "Склон",
        "Уступ",
      ]
    : [
        "Rectangles",
        "Bay · 60°",
        "Wings · 45°",
        "Facade · 22.5°",
        "Slope",
        "Step",
      ];
  return (
    <div className="veil">
      <section className="editor" role="dialog" aria-modal="true">
        <button className="close" onClick={close}>
          ×
        </button>
        <small>
          {ru ? "ПЛАНИРОВКА" : "LAYOUT"} · {plan + 1} / {count}
        </small>
        <h2>{ru ? "Мой дом" : "My home"}</h2>
        <button className="action" onClick={() => apply(studio, 0)}>
          {ru ? "Студия · 36 м²" : "Studio · 36 m²"}
        </button>
        <div className="plans">
          {shapes.map((s, i) => (
            <button
              key={i}
              aria-pressed={i === shape}
              onClick={() => set(i * 720 + (plan % 720))}
            >
              {i >= offset ? (
                <svg
                  viewBox="0 0 18 18"
                  width="28"
                  height="28"
                  style={{ fill: "#406259", stroke: "none" }}
                >
                  <polygon
                    points={
                      "0,18 18,18 " +
                      [...profiles[i - offset]]
                        .reverse()
                        .map((v, k) => 18 - 6 * k + "," + (6 - v))
                        .join(" ")
                    }
                  />
                </svg>
              ) : (
                s.split("/").map((r, j) => (
                  <div key={j}>
                    {[...r].map((c, k) => (
                      <i key={k} style={{ opacity: +c }} />
                    ))}
                  </div>
                ))
              )}
            </button>
          ))}
        </div>
        <p>
          {face && <strong>{titles[shape - offset]} · </strong>}
          {ru
            ? "Выберите комнату для героя. Меняйте её назначение списком ниже."
            : "Choose a starting room. Change its use below."}
        </p>
        <div
          className="blueprint"
          style={{
            gridTemplateColumns:
              "repeat(" +
              (Math.max(...cells.map((c) => c.x)) / 6 + 1) +
              ",1fr)",
          }}
        >
          {cells.map(({ x, z, id, left, right }, i) => (
            <button
              key={i}
              onClick={() => select(i)}
              style={{
                gridColumn: x / 6 + 1,
                ...(peak && z === 0
                  ? {
                      height: (44 * (6 + peak)) / 6,
                      paddingTop: (44 * peak) / 6,
                      clipPath:
                        "polygon(0 " +
                        (100 * (peak - left)) / (6 + peak) +
                        "%,100% " +
                        (100 * (peak - right)) / (6 + peak) +
                        "%,100% 100%,0 100%)",
                    }
                  : {}),
                gridRow: z / 6 + 1,
                backgroundColor: colors[id],
              }}
              aria-pressed={i === index}
            >
              {index === i ? "● " : ""}
              {names[lang][id]}
            </button>
          ))}
        </div>
        <label>
          {ru ? "Назначение" : "Room type"}
          <select
            value={cells[index].id}
            onChange={(e) => {
              const a = order(plan % 720),
                j = a.indexOf(+e.target.value);
              [a[j], a[index]] = [a[index], a[j]];
              set(shape * 720 + encode(a));
            }}
          >
            {names[lang].map((n, i) => (
              <option value={i} key={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <button onClick={() => set(Math.floor(Math.random() * count))}>
            {ru ? "Случайно" : "Shuffle"}
          </button>
          <button className="action" onClick={() => apply(plan, index)}>
            {ru ? "Заселиться" : "Move in"}
          </button>
        </div>
      </section>
    </div>
  );
}
