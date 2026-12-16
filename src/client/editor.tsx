import React, { useState } from "react";
import {
  flat,
  count,
  colors,
  names,
  encode,
  order,
  shapes,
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
  const [plan, set] = useState(initial),
    [index, select] = useState(0);
  const ru = lang === "ru",
    cells = flat(plan),
    shape = Math.floor(plan / 720);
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
        <div className="plans">
          {shapes.map((s, i) => (
            <button
              key={i}
              aria-pressed={i === shape}
              onClick={() => set(i * 720 + (plan % 720))}
            >
              {s.split("/").map((r, j) => (
                <div key={j}>
                  {[...r].map((c, k) => (
                    <i key={k} style={{ opacity: +c }} />
                  ))}
                </div>
              ))}
            </button>
          ))}
        </div>
        <p>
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
          {cells.map(({ x, z, id }, i) => (
            <button
              key={i}
              onClick={() => select(i)}
              style={{
                gridColumn: x / 6 + 1,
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
