import React, { useRef, useState } from "react";
import {
  catalogue,
  flat,
  footprint,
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

const labels: Record<string, string[]> = {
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
  overlap: [
    "Здесь уже есть мебель или растение",
    "Furniture or plant in the way",
  ],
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
}: {
  player: Player;
  lang: "ru" | "en";
  preview: (cmd?: Furnish) => void;
  close: () => void;
  save: (cmd: Furnish) => void;
  busy: boolean;
  failed: boolean;
}) {
  const l = lang === "ru" ? 0 : 1,
    t = (a: string, b: string) => (l ? b : a);
  const plan = player.plan ?? 0,
    cells = flat(plan);
  const [room, choose] = useState(
    cells.find(
      (c) => Math.abs(player.x - c.x) <= 3 && Math.abs(player.z - c.z) <= 3,
    )?.id ?? 0,
  );
  const cell = cells.find((c) => c.id === room)!;
  const saved = player.decor?.[room] ?? original(room);
  const [draft, change] = useState<Finish>(saved);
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

  const [selected, pick] = useState(-1),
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
      z: ((e.clientY - r.top) / r.height) * 6 - 3,
    };
  }
  function move(id: number, x: number, z: number) {
    const [kind, , , turn] = draft.items[id];
    const snap = (n: number) =>
      Math.min(2.75, Math.max(-2.75, Math.round(n * 4) / 4));
    replace(id, [kind, snap(x), snap(z), turn]);
  }
  function add(kind: string) {
    let next: Piece = [kind, 0, 0, 0];
    search: for (let j = -5; j <= 5; j++)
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
        className="studio"
        role="dialog"
        aria-label={t("Обстановка", "Decor")}
        aria-modal="true"
      >
        <div className="studioTop">
          <strong>{t("Обстановка", "Decor")}</strong>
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
                borderColor: paints[draft.paint],
                background: sample(floor),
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
              {[0, 1, 2, 3].map((i) => (
                <i key={i} style={{ transform: "rotate(" + i * 90 + "deg)" }} />
              ))}
              <span className="tree">✿</span>
              {draft.items.map((p, i) => {
                const [k, x, z, w, d] = footprint(p);
                return (
                  <button
                    key={i}
                    title={labels[k][l]}
                    aria-label={labels[k][l]}
                    aria-pressed={selected === i}
                    className={selected === i && error ? "clash" : ""}
                    style={{
                      left: ((x + 3) * 100) / 6 + "%",
                      top: ((z + 3) * 100) / 6 + "%",
                      width: (w * 100) / 6 + "%",
                      height: (d * 100) / 6 + "%",
                    }}
                    onPointerDown={(e) => {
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
                        width: (p[3] % 2 ? d / w : 1) * 100 + "%",
                        height: (p[3] % 2 ? w / d : 1) * 100 + "%",
                        transform:
                          "translate(-50%,-50%) rotate(" + p[3] * 90 + "deg)",
                      }}
                    >
                      <Icon kind={k} />
                    </span>
                  </button>
                );
              })}
              {Math.max(Math.abs(heroX), Math.abs(heroZ)) < 3 && (
                <b
                  style={{
                    top: ((heroZ + 3) * 100) / 6 + "%",
                    left: ((heroX + 3) * 100) / 6 + "%",
                  }}
                >
                  ●
                </b>
              )}
            </div>
            <div className="tools">
              <span>{item ? labels[item[0]][l] : t("Выбор", "Select")}</span>
              <button
                disabled={!item}
                onClick={() =>
                  replace(selected, [
                    item[0],
                    item[1],
                    item[2],
                    (item[3] + 1) % 4,
                  ])
                }
              >
                ↻ 90°
              </button>
              <button
                disabled={!item || item[0] === "lamp"}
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
            </div>
          </section>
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
              {[...catalogue.keys()]
                .filter((k) => k !== "lamp")
                .map((k) => (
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
        </div>
        <div className="history">
          <button
            disabled={!past.length}
            onClick={() => {
              redo([draft, ...future]);
              change(past.at(-1)!);
              undo(past.slice(0, -1));
              pick(-1);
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
              pick(-1);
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
              set(saved);
              pick(-1);
            }}
          >
            {t("Сбросить", "Reset")}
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
            {t("Сохранить", "Save")}
          </button>
        </div>
      </section>
    </div>
  );
}
