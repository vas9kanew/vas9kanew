import { isStudio } from "../shared/houses.js";
import { currentRoom, suggestSpot } from "../shared/gear.js";
import React, { useRef, useState } from "react";
import {
  partitions,
  catalogue,
  flat,
  rect,
  contains,
  names,
  original,
  paints,
  floors,
  defaultFloor,
  problem,
  type Furnish,
  type Piece,
  type Finish,
} from "../shared/flat.js";
import { type Player } from "../shared/layout.js";
import "./decor.css";

export const labels: Record<string, string[]> = {
  smallChest: ["Тумба", "Nightstand"],
  sofa: ["Диван", "Sofa"],
  coffee: ["Журнальный стол", "Coffee table"],
  tv: ["Телевизор", "TV"],
  bed: ["Кровать", "Bed"],
  lamp: ["Лампа", "Lamp"],
  chest: ["Комод", "Dresser"],
  desk: ["Письменный стол", "Desk"],
  seat: ["Кресло", "Chair"],
  books: ["Стеллаж", "Bookcase"],
  counter: ["Плита", "Stove"],
  fridge: ["Холодильник", "Fridge"],
  table: ["Обеденный стол", "Dining table"],
  tub: ["Ванна", "Tub"],
  sink: ["Раковина", "Sink"],
  wc: ["Унитаз", "Toilet"],
  bench: ["Скамья", "Bench"],
};
const reasons = {
  edge: ["Предмет выходит за стену", "Outside the room"],
  door: [
    "Оставьте проход к дверям и центру",
    "Keep doors and the center accessible",
  ],
  overlap: ["Здесь уже есть мебель", "Furniture in the way"],
  hero: ["Оставьте герою место для прохода", "Leave a path for the resident"],
  limit: ["Максимум 12 предметов", "Up to 12 items"],
  lamp: ["Лампа должна остаться в спальне", "Keep the lamp in the bedroom"],
};
function Icon({ kind }: { kind: string }) {
  const soft = ["bed", "sofa", "seat", "bench"].includes(kind);
  return (
    <svg preserveAspectRatio="none" aria-hidden="true" viewBox="0 0 40 40">
      <rect
        x="2"
        y="3"
        width="36"
        height="34"
        rx="5"
        fill={soft ? "#316b68" : "#965632"}
      />
      <rect
        x="4"
        y="5"
        width="32"
        height="28"
        rx="4"
        fill={soft ? "#75aea0" : "#e8ae69"}
      />
      {kind === "bed" ? (
        <>
          <path d="M6 6h13v9H6zm15 0h13v9H21z" fill="#fff0ce" />
          <path d="M4 25h32v6H4z" fill="#f6b642" />
        </>
      ) : soft ? (
        <path d="M6 7h28v8H6zm0 10h13v14H6zm15 0h13v14H21z" fill="#42817b" />
      ) : ["wc", "sink", "tub", "lamp"].includes(kind) ? (
        <ellipse
          cx="20"
          cy="19"
          rx="14"
          ry="12"
          fill={kind === "lamp" ? "#ffed95" : "#afe2dc"}
          stroke="white"
          strokeWidth="3"
        />
      ) : kind === "counter" ? (
        <>
          {[12, 28].flatMap((x) =>
            [12, 26].map((y) => (
              <circle key={x + "-" + y} cx={x} cy={y} r="6" fill="#42372e" />
            )),
          )}
        </>
      ) : kind === "books" ? (
        <>
          {["#b84e32", "#eecc76", "#387979", "#f1ebcb", "#985552"].map(
            (fill, i) => (
              <rect
                key={i}
                x={5 + i * 6}
                y="8"
                width="5"
                height="21"
                fill={fill}
              />
            ),
          )}
        </>
      ) : (
        <>
          <rect
            x="7"
            y="9"
            width="26"
            height="15"
            rx="2"
            fill={
              ["tv", "desk"].includes(kind)
                ? "#31475d"
                : kind === "fridge"
                  ? "#fff2cd"
                  : "#c4854b"
            }
          />
          <rect x="14" y="26" width="12" height="3" rx="1" fill="#f9db96" />
        </>
      )}
    </svg>
  );
}
export function Decorator({
  player,
  lang,
  close,
  preview,
  save,
  busy,
  failed,
  placing,
}: {
  player: Player;
  lang: "ru" | "en";
  preview: (cmd?: Furnish) => void;
  close: () => void;
  save: (cmd: Furnish) => void;
  busy: boolean;
  failed: boolean;
  placing?: string;
}) {
  const l = lang === "ru" ? 0 : 1,
    t = (a: string, b: string) => (l ? b : a);
  const plan = player.plan ?? 0,
    cells = flat(plan);
  const [room, choose] = useState(
    (placing ? currentRoom(player)?.id : undefined) ??
      cells.find((c) => contains(c, player.x - c.x, player.z - c.z))?.id ??
      0,
  );
  const cell = cells.find((c) => c.id === room)!;
  const ext = Math.max(cell.left, cell.right),
    depth = 6 + ext;
  const saved = player.decor?.[room] ?? original(room);
  const [draft, change] = useState<Finish>(() =>
    placing
      ? { ...saved, items: [...saved.items, suggestSpot(player, placing)] }
      : saved,
  );
  const [past, undo] = useState<Finish[]>([]),
    [future, redo] = useState<Finish[]>([]);
  const [showing, show] = useState(false);
  const floor = draft.floor ?? defaultFloor(room);
  const history = useRef(false);
  function set(value: React.SetStateAction<Finish>) {
    if (!drag.current || !history.current)
      undo((list) => [...list.slice(-39), draft]);
    history.current = !!drag.current;
    redo([]);
    change(value);
  }
  function sample(i: number) {
    const [, , a, b] = floors[i];
    const color = (n: number) => "#" + n.toString(16).padStart(6, "0");
    return i < 4
      ? "repeating-linear-gradient(90deg," +
          color(a) +
          " 0 10%," +
          color(b) +
          " 10% 20%)"
      : "conic-gradient(" +
          color(a) +
          " 25%," +
          color(b) +
          " 0 50%," +
          color(a) +
          " 0 75%," +
          color(b) +
          " 0) 0 0/25% 25%";
  }

  const [selected, pick] = useState(placing ? saved.items.length : -1),
    [pending, wait] = useState(false);
  const item = draft.items[selected];
  const error = problem(plan, room, draft, player, player.decor);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    z: number;
    dx: number;
    dz: number;
  } | null>(null);
  function replace(i: number, p: Piece) {
    set((d) => ({ ...d, items: d.items.map((a, j) => (j === i ? p : a)) }));
  }
  function point(e: React.PointerEvent) {
    const r = board.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 6 - 3,
      z: ((e.clientY - r.top) / r.height) * depth - 3 - ext,
    };
  }
  function move(id: number, x: number, z: number) {
    const [kind, , , turn] = draft.items[id];
    const snap = (n: number, min = -2.75) =>
      Math.min(2.75, Math.max(min, Math.round(n * 4) / 4));
    replace(id, [kind, snap(x), snap(z, -2.75 - ext), turn]);
  }
  function add(kind: string) {
    let next: Piece = [kind, 0, 0, 0];
    search: for (let j = -5 - Math.floor(ext * 2); j <= 5; j++)
      for (let i = -5; i <= 5; i++) {
        const candidate: Piece = [kind, i / 2, j / 2, 0];
        if (
          !problem(
            plan,
            room,
            { ...draft, items: [...draft.items, candidate] },
            player,
            player.decor,
          )
        ) {
          next = candidate;
          break search;
        }
      }
    pick(draft.items.length);
    set({ ...draft, items: [...draft.items, next] });
  }
  const heroX = player.x - cell.x,
    heroZ = player.z - cell.z;
  if (showing)
    return (
      <button
        className="returnStudio"
        onClick={() => {
          preview();
          show(false);
        }}
      >
        ← {t("К редактору", "Back to editor")}
      </button>
    );
  return (
    <div className="veil">
      <section
        className={placing ? "studio placing" : "studio"}
        role="dialog"
        aria-label={
          placing
            ? t("Куда поставить?", "Choose a spot")
            : t("Обстановка", "Decor")
        }
        aria-modal="true"
      >
        <div className="studioTop">
          <strong>
            {placing
              ? t("Куда поставить?", "Choose a spot")
              : t("Обстановка", "Decor")}
          </strong>
          {placing || isStudio(plan) ? (
            <b>{isStudio(plan) ? t("Студия", "Studio") : names[lang][room]}</b>
          ) : (
            <select
              aria-label={t("Комната", "Room")}
              value={room}
              disabled={dirty}
              onChange={(e) => {
                const n = +e.target.value;
                choose(n);
                pick(-1);
                change(player.decor?.[n] ?? original(n));
                undo([]);
                redo([]);
              }}
            >
              {names[lang].map((s, i) => (
                <option key={i} value={i}>
                  {s}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={close}
            aria-label={t("Закрыть без сохранения", "Discard changes")}
          >
            ×
          </button>
        </div>
        <div className="studioBody">
          <section>
            <div
              ref={board}
              className="floor"
              style={{
                aspectRatio: "6/" + depth,
                maxWidth:
                  "min(" + (390 * 6) / depth + "px," + 240 / depth + "dvh)",
                border: 0,
                outline: "none",
                background: "transparent",
              }}
              onPointerDown={(e) => {
                if (item && e.target === board.current) {
                  const { x, z } = point(e);
                  move(selected, x, z);
                }
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d) return;
                const p = point(e);
                if (Math.hypot(p.x - d.x, p.z - d.z) > 0.05)
                  move(d.id, p.x + d.dx, p.z + d.dz);
              }}
              onLostPointerCapture={() => (drag.current = null)}
              onPointerUp={() => (drag.current = null)}
            >
              <div
                style={{
                  pointerEvents: "none",
                  inset: 0,
                  ...{
                    clipPath: ext
                      ? "polygon(0 " +
                        (100 * (ext - cell.left)) / depth +
                        "%,100% " +
                        (100 * (ext - cell.right)) / depth +
                        "%,100% 100%,0 100%)"
                      : undefined,
                    background: sample(floor),
                  },
                }}
              />
              <svg
                viewBox={"0 0 6 " + depth}
                preserveAspectRatio="none"
                style={{
                  pointerEvents: "none",
                  width: "100%",
                  height: "100%",
                  inset: 0,
                }}
              >
                <polygon
                  points={`0,${ext - cell.left} 6,${ext - cell.right} 6,${depth} 0,${depth}`}
                  style={{
                    stroke: paints[draft.paint],
                    strokeWidth: 0.24,
                    fill: "none",
                  }}
                />
                {isStudio(plan) &&
                  partitions.map((w, i) => (
                    <rect
                      key={i}
                      x={3 + w.x - w.w / 2}
                      y={3 + w.z - w.d / 2}
                      width={w.w}
                      height={w.d}
                      style={{ fill: "#644331", stroke: "none" }}
                    />
                  ))}
                {cells
                  .filter((c) => Math.hypot(cell.x - c.x, cell.z - c.z) === 6)
                  .map((c) => {
                    const x = 3 + (c.x - cell.x) / 2,
                      z = 3 + ext + (c.z - cell.z) / 2;
                    return (
                      <path
                        key={c.id}
                        d={x === 3 ? `M2.2 ${z}h1.6` : `M${x} ${z - 0.8}v1.6`}
                        style={{ stroke: "#a7714c", strokeWidth: 0.3 }}
                      />
                    );
                  })}
              </svg>
              {draft.items.map((p, i) => {
                const { k, x, z, w, d } = rect(p);
                return (
                  <button
                    key={i}
                    disabled={!!placing && i !== selected}
                    title={labels[k][l]}
                    aria-label={labels[k][l]}
                    aria-pressed={selected === i}
                    className={selected === i && error ? "clash" : ""}
                    style={{
                      transform:
                        "translate(-50%,-50%) rotate(" + p[3] * 90 + "deg)",
                      left: ((x + 3) * 100) / 6 + "%",
                      top: ((z + 3 + ext) * 100) / depth + "%",
                      width: (w * 100) / 6 + "%",
                      height: (d * 100) / depth + "%",
                    }}
                    onPointerDown={(e) => {
                      if (placing && i !== selected) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      pick(i);
                      const a = point(e);
                      history.current = false;
                      drag.current = { id: i, ...a, dx: x - a.x, dz: z - a.z };
                    }}
                    onClick={() => pick(i)}
                  >
                    <span
                      style={{
                        width: 100 + "%",
                        height: 100 + "%",
                        transform: "translate(-50%,-50%)",
                      }}
                    >
                      <Icon kind={k} />
                    </span>
                  </button>
                );
              })}
              {contains(cell, heroX, heroZ) && (
                <b
                  style={{
                    top: ((heroZ + 3 + ext) * 100) / depth + "%",
                    left: ((heroX + 3) * 100) / 6 + "%",
                  }}
                >
                  ●
                </b>
              )}
            </div>
            <div className="tools">
              <span>
                {item
                  ? labels[item[0]][l] + " " + item[3] * 90 + "°"
                  : t("Выбор", "Select")}
              </span>
              <button
                disabled={!item}
                onClick={() =>
                  replace(selected, [
                    item[0],
                    item[1],
                    item[2],
                    (item[3] + 0.25) % 4,
                  ])
                }
              >
                {t("↻ 22,5°", "↻ 22.5°")}
              </button>
              {!placing && (
                <button
                  disabled={!item}
                  onClick={() => {
                    set({
                      ...draft,
                      items: draft.items.filter((_, i) => i !== selected),
                    });
                    pick(-1);
                  }}
                >
                  {t("Убрать", "Remove")}
                </button>
              )}{" "}
            </div>
          </section>
          {!placing && (
            <section>
              <h3>
                {t("Пол", "Floor")} · {floors[floor][l]}
              </h3>
              <div className="swatches">
                {floors.map((f, i) => (
                  <button
                    key={i}
                    title={f[l]}
                    aria-label={f[l]}
                    aria-pressed={floor === i}
                    style={{ background: sample(i) }}
                    onClick={() => set({ ...draft, floor: i })}
                  />
                ))}
              </div>
              <h3>{t("Цвет стен", "Walls")}</h3>
              <div className="paints">
                {paints.map((color, i) => (
                  <button
                    key={i}
                    aria-label={t("Цвет ", "Color ") + (i + 1)}
                    aria-pressed={draft.paint === i}
                    style={{ background: color }}
                    onClick={() => set({ ...draft, paint: i })}
                  />
                ))}
              </div>
              <h3>
                {t("Каталог", "Catalogue")} · {draft.items.length}/12
              </h3>
              <div className="shelf">
                {[...catalogue.keys()].map((k) => (
                  <button
                    key={k}
                    disabled={draft.items.length >= 12}
                    onClick={() => add(k)}
                  >
                    <Icon kind={k} />
                    {labels[k][l]}
                  </button>
                ))}
              </div>
            </section>
          )}{" "}
        </div>
        <div className="history">
          <button
            disabled={!past.length}
            onClick={() => {
              redo([draft, ...future]);
              change(past.at(-1)!);
              undo(past.slice(0, -1));
              if (!placing) pick(-1);
            }}
          >
            ↶ {t("Назад", "Undo")}
          </button>
          <button
            disabled={!future.length}
            onClick={() => {
              undo([...past, draft]);
              change(future[0]);
              redo(future.slice(1));
              if (!placing) pick(-1);
            }}
          >
            ↷ {t("Повтор", "Redo")}
          </button>
          <button
            disabled={!!error}
            onClick={() => {
              preview({ type: "furnish", room, finish: draft });
              show(true);
            }}
          >
            {t("Примерить", "Preview")} 3D
          </button>
        </div>
        <div className="studioBottom">
          <div role="status" className={error ? "warn" : ""}>
            {error
              ? reasons[error][l]
              : failed
                ? t(
                    "Дождитесь остановки героя и повторите.",
                    "Wait for movement to end, then retry.",
                  )
                : pending
                  ? t("Проверяем…", "Checking…")
                  : t(
                      "Перетащите предмет или выберите его и нажмите на пол.",
                      "Drag an item or select it and tap the floor.",
                    )}
          </div>
          <button
            disabled={!dirty || pending}
            onClick={() => {
              if (placing) {
                close();
                return;
              }
              set(saved);
              pick(-1);
            }}
          >
            {placing ? t("Отмена", "Cancel") : t("Сбросить", "Reset")}
          </button>
          <button
            className="save"
            disabled={!dirty || !!error || busy || pending}
            onClick={() => {
              wait(true);
              save({ type: "furnish", room, finish: draft });
              window.setTimeout(() => wait(false), 2100);
            }}
          >
            {placing ? t("Поставить", "Place") : t("Сохранить", "Save")}
          </button>
        </div>
      </section>
    </div>
  );
}
