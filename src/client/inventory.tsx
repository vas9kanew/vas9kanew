import { wallet } from "../shared/market.js";
import React, { useEffect, useRef, useState } from "react";
import * as T from "three";
import { hero } from "./hero.js";
import {
  gear,
  bonus,
  wardrobe,
  parts,
  cargo,
  size,
  cells,
  weight,
  weightLimit,
  fits,
  currentRoom,
  pack,
  equip,
  coolerLimit,
  type EquipmentAction,
} from "../shared/gear.js";
import { things } from "../shared/actions.js";
import { foods } from "../shared/food.js";
import { labels } from "./decor.js";
import type { Player } from "../shared/layout.js";

import "./inventory.css";

export function Portrait({ player }: { player: Player }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<(p: Player) => void>(() => {});
  useEffect(() => {
    const renderer = new T.WebGLRenderer({
      canvas: canvas.current!,
      alpha: true,
      antialias: true,
    });
    renderer.setSize(320, 400, false);
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-0.86, 0.86, 1.075, -1.075, 0.1, 10);
    camera.position.set(0.52, 1.42, 4);
    camera.lookAt(0, 0.92, 0);
    const sun = new T.DirectionalLight(0xfff1db, 2.35);
    sun.position.set(-3, 5, 4);
    scene.add(sun, new T.HemisphereLight(0xfff8ee, 0xffd8bf, 1.97));
    const render = hero(
      scene,
      () => renderer.render(scene, camera),
      () => {},
    );
    paint.current = (p) =>
      render(
        {
          ...p,
          x: 0,
          z: 0,
          wave: undefined,
          shift: undefined,
          life: undefined,
          path: undefined,
        },
        true,
      );
    return () => {
      scene.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.material.dispose();
          m.geometry.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);
  const visible = gear(player);
  const appearance = JSON.stringify([
    visible.look,
    visible.left,
    visible.right,
  ]);
  useEffect(() => paint.current(player), [appearance]);
  return <canvas ref={canvas} className="portrait" />;
}
const fieldNames = {
  face: ["Лицо", "Face"],
  skin: ["Кожа", "Skin"],
  hair: ["Волосы", "Hair"],
  top: ["Верх", "Top"],
  bottom: ["Низ", "Bottom"],
  hat: ["Голова", "Head"],
};
export function TakeButton({
  player,
  object,
  ru,
  busy,
  send,
}: {
  player: Player;
  object: { key: string; kind: string };
  ru: boolean;
  busy: boolean;
  send: (a: EquipmentAction) => void;
}) {
  const timer = useRef<number | undefined>(undefined);
  const [holding, hold] = useState(false);
  const g = gear(player);
  const available = Object.hasOwn(cargo, object.kind) && !!pack(g, object.kind);
  const disabled = busy || !available;
  function cancel() {
    clearTimeout(timer.current);
    timer.current = undefined;
    hold(false);
  }
  useEffect(() => {
    cancel();
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [disabled, object.key, object.kind, player]);
  if (!Object.hasOwn(cargo, object.kind)) return null;
  function start() {
    if (disabled || timer.current !== undefined) return;
    hold(true);
    timer.current = window.setTimeout(() => {
      cancel();
      send({ type: "take", key: object.key });
    }, 3000);
  }
  const [w, h, mass] = cargo[object.kind];
  const label = available
    ? ru
      ? "Взять"
      : "Take"
    : weight(g) + mass > weightLimit
      ? ru
        ? "Перевес"
        : "Too heavy"
      : ru
        ? "Нет места"
        : "No space";
  const name = labels[object.kind][ru ? 0 : 1];
  return (
    <button
      className="take action"
      data-holding={holding}
      disabled={disabled}
      title={name + " · " + w + "×" + h + " · " + mass}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.isPrimary && e.button === 0) {
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }
      }}
      onPointerMove={(e) => {
        if (!holding) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          cancel();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onBlur={cancel}
      onKeyDown={(e) => {
        if ([" ", "Enter"].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) start();
        }
      }}
      onKeyUp={(e) => {
        if ([" ", "Enter"].includes(e.key)) cancel();
      }}
    >
      {label} · {name}
      {available && (ru ? " · 3 с" : " · 3 s")}
    </button>
  );
}
export function Inventory({
  player,
  ru,
  busy,
  place,
  openCooler,
  mirror,
  send,
  close,
}: {
  player: Player;
  ru: boolean;
  busy: boolean;
  place: (index: number, kind: string) => void;
  openCooler: () => void;
  mirror: boolean;
  send: (a: EquipmentAction) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const g = gear(player),
    l = ru ? 0 : 1;
  const [draft, setDraft] = useState(g.look),
    [index, select] = useState(-1),
    [note, message] = useState("");
  const nearby = things(player).filter(
    (o) => o.near && Object.hasOwn(cargo, o.kind),
  );
  const canDress = nearby.some((o) => o.kind === "chest");
  const [style, showStyle] = useState(mirror);
  const item = g.bag[index];
  const name = (kind: string) =>
    (
      ({
        book: ["Книга", "Book"],
        flask: ["Фляга", "Flask"],
        empty: ["Свободно", "Empty"],
        ...labels,
      }) as Record<string, string[]>
    )[kind || "empty"][l];
  function perform(a: EquipmentAction) {
    if (a.type !== "snack" && !equip(player, a)) {
      message(
        ru
          ? "Нет места. Попробуй другое расположение."
          : "No space. Try a different position.",
      );
      return;
    }
    message("");
    send(a);
    if (a.type !== "arrange") select(-1);
  }
  const drag = useRef<{
    id: number;
    i: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
    moving: boolean;
  } | null>(null);
  const [target, mark] = useState<{
    i: number;
    at: number;
    valid: boolean;
  } | null>(null);
  function drop(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return null;
    if (!d.moving && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)
      return null;
    d.moving = true;
    const first =
      e.currentTarget.parentElement!.children[0].getBoundingClientRect();
    const pitch =
      e.currentTarget.parentElement!.children[1].getBoundingClientRect().left -
      first.left;
    const col = Math.floor((e.clientX - first.left + 2) / pitch) - d.dx;
    const row = Math.floor((e.clientY - first.top + 2) / pitch) - d.dy;
    const at = col + row * 4;
    if (col < 0 || col >= 4 || row < 0 || row >= 3) return null;
    return {
      i: d.i,
      at,
      valid: fits(
        g.bag.filter((_, j) => j !== d.i),
        { ...g.bag[d.i], at },
      ),
    };
  }
  function stopDrag() {
    drag.current = null;
    mark(null);
  }
  const total = g.cooler.reduce((sum, id) => sum + foods[id].calories, 0);
  return (
    <dialog className="inventory" ref={ref} onClose={close}>
      <div className="kit-title">
        <h2>
          {style ? (ru ? "У зеркала" : "Mirror") : ru ? "Рюкзак" : "Backpack"}
        </h2>
        <b>{wallet(player)} 🪙</b>
        <button
          onClick={() => ref.current?.close()}
          aria-label={ru ? "Закрыть" : "Close"}
        >
          ×
        </button>
      </div>
      {player.career && !style && (
        <div>
          {ru ? "Торговля" : "Retail"} · {player.career.experience} XP ·{" "}
          {ru ? "Заработано" : "Earned"} {player.career.earned} 🪙
        </div>
      )}
      {player.receipt && !style && (
        <small>
          {ru ? "Чек" : "Receipt"} №{player.receipt.number} · −
          {player.receipt.total} 🪙
        </small>
      )}
      <div className="kit-top">
        <Portrait
          player={{ ...player, gear: { ...g, look: style ? draft : g.look } }}
        />
        <div className="outfit">
          {parts
            .filter((k) => style || ["hat", "top", "bottom"].includes(k))
            .map((k) => (
              <label key={k}>
                {fieldNames[k][l]}
                {style ? (
                  <select
                    disabled={busy}
                    value={draft[k]}
                    onChange={(e) =>
                      setDraft({ ...draft, [k]: Number(e.target.value) })
                    }
                  >
                    {wardrobe[k].map((option, i) => (
                      <option key={i} value={i}>
                        {option[l]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <b>{wardrobe[k][g.look[k]][l]}</b>
                )}
              </label>
            ))}
          {!style &&
            (["left", "right"] as const).map((hand) => (
              <div className="hand" key={hand}>
                {hand === "left"
                  ? ru
                    ? "Левая рука"
                    : "Left hand"
                  : ru
                    ? "Правая рука"
                    : "Right hand"}
                <button
                  disabled={
                    busy ||
                    (!g[hand] &&
                      !(item && ["flask", "book"].includes(item.kind)))
                  }
                  onClick={() =>
                    perform(
                      g[hand]
                        ? { type: "store", hand }
                        : { type: "carry", hand, index },
                    )
                  }
                >
                  {g[hand]
                    ? name(g[hand]) + " ↓"
                    : item && ["flask", "book"].includes(item.kind)
                      ? name(item.kind) + " ↑"
                      : name("")}
                </button>
              </div>
            ))}
          <b className="stylebonus">
            {ru ? "Настроение" : "Mood"} +{bonus(style ? draft : g.look)}%
          </b>
        </div>
      </div>
      {style ? (
        <div className="kit-row">
          <button
            onClick={() => {
              setDraft(g.look);
              showStyle(false);
            }}
          >
            {ru ? "К рюкзаку" : "Backpack"}
          </button>
          <button
            className="primary"
            disabled={!canDress || busy}
            onClick={() => {
              perform({ type: "dress", look: draft });
              showStyle(false);
            }}
          >
            {ru ? "Надеть" : "Wear"}
          </button>
        </div>
      ) : (
        <>
          {canDress ? (
            <button
              className="primary"
              onClick={() => {
                setDraft(g.look);
                showStyle(true);
              }}
            >
              {ru ? "Переодеться" : "Change outfit"}
            </button>
          ) : (
            <p>
              {ru
                ? "Переодеться можно у зеркала над комодом."
                : "Change outfits at the dresser mirror."}
            </p>
          )}
          <div className="kit-row">
            <b>
              {ru ? "Клетки" : "Cells"} {g.bag.flatMap(cells).length}/12
            </b>
            <b>
              {ru ? "Вес" : "Weight"} {weight(g)}/{weightLimit}
            </b>
          </div>
          <div className="pack-grid">
            {Array.from({ length: 12 }, (_, at) => (
              <button
                key={at}
                aria-label={String(at + 1)}
                disabled={!item || busy}
                style={{
                  gridRow: 1 + Math.floor(at / 4),
                  gridColumn: 1 + (at % 4),
                }}
                onClick={() =>
                  perform({ type: "arrange", index, at, turned: item.turned })
                }
              />
            ))}
            {g.bag.map((parcel, i) => {
              const [w, h] = size(parcel);
              return (
                <button
                  key={i}
                  className="parcel"
                  aria-pressed={index === i}
                  style={{
                    gridRow: 1 + Math.floor(parcel.at / 4) + " / span " + h,
                    gridColumn: 1 + (parcel.at % 4) + " / span " + w,
                  }}
                  disabled={busy}
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    if (!e.isPrimary || e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const r = e.currentTarget.getBoundingClientRect();
                    drag.current = {
                      id: e.pointerId,
                      i,
                      x: e.clientX,
                      y: e.clientY,
                      dx: Math.floor(((e.clientX - r.left) * w) / r.width),
                      dy: Math.floor(((e.clientY - r.top) * h) / r.height),
                      moving: false,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (drag.current) mark(drop(e));
                  }}
                  onPointerCancel={stopDrag}
                  onLostPointerCapture={stopDrag}
                  onPointerUp={(e) => {
                    const d = drag.current;
                    if (!d || d.id !== e.pointerId) return;
                    const dest = drop(e);
                    stopDrag();
                    message("");
                    if (!d.moving) {
                      select(index === i ? -1 : i);
                      return;
                    }
                    select(i);
                    if (dest && dest.at !== parcel.at)
                      perform({
                        type: "arrange",
                        index: i,
                        at: dest.at,
                        turned: parcel.turned,
                      });
                  }}
                  onClick={(e) => {
                    if (!e.detail) {
                      select(index === i ? -1 : i);
                      message("");
                    }
                  }}
                >
                  {name(parcel.kind)}
                  <br />
                  {w}×{h} · {cargo[parcel.kind][2]}
                </button>
              );
            })}
            {target && (
              <div
                className="drop-mark"
                data-valid={target.valid}
                style={{
                  gridColumn:
                    1 +
                    (target.at % 4) +
                    " / span " +
                    Math.min(4 - (target.at % 4), size(g.bag[target.i])[0]),
                  gridRow:
                    1 +
                    Math.floor(target.at / 4) +
                    " / span " +
                    Math.min(
                      3 - Math.floor(target.at / 4),
                      size(g.bag[target.i])[1],
                    ),
                }}
              />
            )}
          </div>
          {item && (
            <div className="kit-row">
              {["book", "flask"].includes(item.kind) ? (
                <span>
                  {ru ? "Выбери свободную руку" : "Choose an empty hand"}
                </span>
              ) : (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      perform({
                        type: "arrange",
                        index,
                        at: item.at,
                        turned: !item.turned,
                      })
                    }
                  >
                    ↻ 90°
                  </button>
                  <button
                    disabled={busy || !!player.hall}
                    onClick={() =>
                      currentRoom(player)
                        ? place(index, item.kind)
                        : message(
                            ru ? "Войди в комнату" : "Step inside the room",
                          )
                    }
                  >
                    {ru ? "Поставить в комнате" : "Place in room"}
                  </button>
                </>
              )}
            </div>
          )}
          <p>
            {ru
              ? "Перетащи предмет или нажми на него и выбери клетку. Стрелка ↓ убирает вещь из руки."
              : "Drag an item or tap it and choose a cell. ↓ stows a held item."}
          </p>
          {note && <p role="status">{note}</p>}
          {nearby.map((o) => (
            <TakeButton
              key={o.key}
              player={player}
              object={o}
              ru={ru}
              busy={busy}
              send={send}
            />
          ))}
          <button className="cooler-open" onClick={openCooler}>
            <b>
              {ru ? "Мини-холодильник" : "Cooler"} {g.cooler.length}/
              {coolerLimit}
            </b>
            <span>
              {total} {ru ? "ккал" : "kcal"} ›
            </span>
          </button>
        </>
      )}
    </dialog>
  );
}
