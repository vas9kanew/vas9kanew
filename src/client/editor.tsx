import React, { useState } from "react";
import { studio, flat, colors, names, order, encode } from "../shared/flat.js";
import { houses, project, projectId, detached } from "../shared/houses.js";
import { area, doorstep } from "../shared/building.js";
import { Exterior } from "./exterior.js";
import "./estate.css";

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
    [index, select] = useState(0),
    [cut, show] = useState(false);
  const t = (ru: string, en: string) => (lang === "ru" ? ru : en);
  const { base, kind, form, tier, improved, expanded, house } = project(plan);
  const cells = flat(plan),
    starter = plan === studio,
    solo = detached(plan);
  const peak = Math.max(...cells.flatMap((c) => [c.left, c.right])),
    entry = doorstep(plan);
  const num = (v: number) =>
    v.toLocaleString(lang, { maximumFractionDigits: 1 }) + t(" м²", " m²");
  const seq = starter ? 0 : base % 720;
  function withEntrance(k: number, f: number) {
    const id = projectId(k, f, seq, tier),
      point = doorstep(id);
    const a = order(seq),
      i = flat(id).findIndex((c) => c.x === point.x && c.z + 2.5 === point.z),
      j = a.indexOf(5);
    [a[i], a[j]] = [a[j], a[i]];
    return projectId(k, f, encode(a), tier);
  }
  function choose(k: number) {
    select(0);
    set(withEntrance(k, houses[k].forms[0]));
  }
  return (
    <div className="veil">
      <section className="editor estate" role="dialog" aria-modal="true">
        <div className="estate-title">
          <div>
            <small>{t("АРХИТЕКТУРА", "ARCHITECTURE")}</small>
            <h2>{starter ? t("Студия", "Studio") : house[lang]}</h2>
          </div>
          <button className="close" onClick={close}>
            ×
          </button>
        </div>
        <div className="house-tabs">
          <button aria-pressed={solo} onClick={() => choose(0)}>
            {t("Частные дома", "Houses")}
          </button>
          <button aria-pressed={!solo} onClick={() => choose(5)}>
            {t("Квартиры", "Apartments")}
          </button>
        </div>
        <div className="house-list">
          {!solo && (
            <button
              aria-pressed={starter}
              onClick={() => {
                set(studio);
                select(0);
              }}
            >
              {t("Студия", "Studio")}
            </button>
          )}
          {houses.map(
            (h, k) =>
              k < 5 === solo && (
                <button
                  key={k}
                  aria-pressed={k === kind && !starter}
                  onClick={() => choose(k)}
                >
                  {h[lang]}
                </button>
              ),
          )}
        </div>
        <div className="maquette">
          <Exterior plan={plan} cut={cut} />
          <button onClick={() => show(!cut)}>
            {cut ? t("Фасад", "Exterior") : t("Разрез", "Cutaway")}
          </button>
          <small>↔ {t("Вращать", "Rotate")}</small>
        </div>
        <div className="spec">
          <b>{num(area(plan))}</b>
          <span>
            {solo
              ? t("1 этаж · свой сад", "1 floor · garden")
              : t("4 этажа · 16 квартир", "4 floors · 16 flats")}
          </span>
        </div>
        {!starter ? (
          <>
            <strong>{t("Контур", "Footprint")}</strong>
            <div className="outlines">
              {house.forms.map((f) => {
                const value = projectId(kind, f, seq, tier),
                  tiles = flat(value);
                return (
                  <button
                    key={f}
                    aria-pressed={form === f}
                    aria-label={t("Контур ", "Footprint ") + (f + 1)}
                    onClick={() => {
                      if (form !== f) set(withEntrance(kind, f));
                    }}
                  >
                    <svg viewBox="-3 -13 24 29" width="42" height="42">
                      {tiles.map(({ x, z, left, right }, k) => (
                        <polygon
                          key={k}
                          points={[
                            [x - 3, z + 3],
                            [x + 3, z + 3],
                            [x + 3, z - 3 - right],
                            [x - 3, z - 3 - left],
                          ]
                            .map((p) => p.join(","))
                            .join(" ")}
                        />
                      ))}
                    </svg>
                  </button>
                );
              })}
            </div>
            <div className="upgrades">
              <button
                aria-pressed={improved}
                onClick={() => set(projectId(kind, form, seq, tier ^ 1))}
              >
                {improved ? "✓ " : ""}
                {t("Отделка", "Finishes")}
                <small>
                  {solo
                    ? t("Навесы и фонари", "Awnings & lights")
                    : t("Навесы и зелень", "Awnings & plants")}
                </small>
              </button>
              <button
                aria-pressed={expanded}
                onClick={() => set(projectId(kind, form, seq, tier ^ 2))}
              >
                {expanded ? "✓ " : ""}
                {t("Расширение", "Extension")}
                <small>
                  +
                  {num(
                    Math.abs(
                      area(plan) - area(projectId(kind, form, seq, tier ^ 2)),
                    ),
                  )}
                </small>
              </button>
            </div>
            <div className="spec">
              <strong>{t("Планировка", "Layout")}</strong>
              <button
                onClick={() =>
                  set(
                    projectId(
                      kind,
                      form,
                      Math.floor(Math.random() * 720),
                      tier,
                    ),
                  )
                }
              >
                ↻ {t("Перемешать", "Shuffle")}
              </button>
            </div>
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
                  aria-pressed={i === index}
                  onClick={() => select(i)}
                  style={{
                    gridColumn: x / 6 + 1,
                    gridRow: z / 6 + 1,
                    backgroundColor: colors[id],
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
                  }}
                >
                  {index === i ? "● " : ""}
                  {names[lang][id]}
                  {entry.x === x && entry.z === z + 2.5 ? " ↑" : ""}
                </button>
              ))}
            </div>
            <label>
              {t("Назначение", "Room type")}
              <select
                value={cells[index].id}
                onChange={(e) => {
                  const a = order(seq),
                    j = a.indexOf(+e.target.value);
                  [a[index], a[j]] = [a[j], a[index]];
                  set(projectId(kind, form, encode(a), tier));
                }}
              >
                {names[lang].map((n, i) => (
                  <option value={i} key={i}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {t(
                "Герой начнёт в отмеченной комнате. Меняй её назначение списком. Стрелка отмечает вход.",
                "Start in the selected room. Use the menu to change its role. The arrow marks the entrance.",
              )}
            </p>
          </>
        ) : (
          <p>
            {t(
              "Стартовая квартира. Выбери другой проект выше, чтобы расширить жильё и поменять планировку.",
              "Starter home. Select a different design above for extensions and room layouts.",
            )}
          </p>
        )}
        <div className="move">
          <button className="action" onClick={() => apply(plan, index)}>
            {t("Заселиться", "Move in")} · {num(area(plan))}
          </button>
        </div>
      </section>
    </div>
  );
}
