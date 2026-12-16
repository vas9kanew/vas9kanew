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
  pack,
  equip,
  coolerLimit,
  type EquipmentAction,
} from "../shared/gear.js";
import { things } from "../shared/actions.js";
import { foods } from "../shared/food.js";
import { labels } from "./decor.js";
import type { Player } from "../shared/layout.js";
import { Dish } from "./dish.js";
import "./inventory.css";

function Portrait({ player }: { player: Player }) {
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
      render({ ...p, x: 0, z: 0, life: undefined, path: undefined }, true);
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
export function Inventory({
  player,
  ru,
  busy,
  mirror,
  send,
  close,
}: {
  player: Player;
  ru: boolean;
  busy: boolean;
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
  const total = g.cooler.reduce((sum, id) => sum + foods[id].calories, 0);
  return (
    <dialog className="inventory" ref={ref} onClose={close}>
      <div className="kit-title">
        <h2>
          {style ? (ru ? "У зеркала" : "Mirror") : ru ? "Рюкзак" : "Backpack"}
        </h2>
        <button
          onClick={() => ref.current?.close()}
          aria-label={ru ? "Закрыть" : "Close"}
        >
          ×
        </button>
      </div>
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
                  onClick={(e) => {
                    if (index === i && e.detail > 0) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const offsetX = Math.floor(
                          ((e.clientX - rect.left) / rect.width) * w,
                        ),
                        offsetY = Math.floor(
                          ((e.clientY - rect.top) / rect.height) * h,
                        );
                      const at = parcel.at + offsetX + 4 * offsetY;
                      if (at !== parcel.at)
                        perform({
                          type: "arrange",
                          index,
                          turned: parcel.turned,
                          at,
                        });
                      else select(-1);
                      return;
                    }
                    select(i);
                    message("");
                  }}
                >
                  {name(parcel.kind)}
                  <br />
                  {w}×{h} · {cargo[parcel.kind][2]}
                </button>
              );
            })}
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
                    disabled={busy}
                    onClick={() => perform({ type: "place", index })}
                  >
                    {ru ? "Поставить в комнате" : "Place in room"}
                  </button>
                </>
              )}
            </div>
          )}
          <p>
            {ru
              ? "Нажми на предмет, затем на свободную клетку. Стрелка ↓ убирает вещь из руки."
              : "Tap an item, then a free cell. ↓ stows a held item."}
          </p>
          {note && <p role="status">{note}</p>}
          {nearby.map((o) => {
            const [w, h, mass] = cargo[o.kind];
            const fits = pack(g, o.kind);
            return (
              <button
                key={o.key}
                className="take"
                disabled={busy || !fits}
                onClick={() => perform({ type: "take", key: o.key })}
              >
                {fits
                  ? ru
                    ? "Взять"
                    : "Pack"
                  : weight(g) + mass > weightLimit
                    ? ru
                      ? "Перевес"
                      : "Too heavy"
                    : ru
                      ? "Нет места"
                      : "No space"}{" "}
                · {name(o.kind)} · {w}×{h} · {mass}
              </button>
            );
          })}
          <div className="kit-row">
            <b>
              {ru ? "Мини-холодильник" : "Cooler"} {g.cooler.length}/
              {coolerLimit}
            </b>
            <span>
              {total} {ru ? "ккал" : "kcal"}
            </span>
          </div>
          {!g.cooler.length && (
            <p>
              {ru
                ? "У холодильника выбери «С собой», затем блюдо."
                : "Choose Take away at the fridge, then a meal."}
            </p>
          )}
          {g.cooler.map((food, i) => (
            <button
              className="snack"
              key={i}
              disabled={busy}
              onClick={() => perform({ type: "snack", index: i })}
            >
              <Dish id={food} />
              {ru ? foods[food].ru : foods[food].en} · {ru ? "Съесть" : "Eat"}
            </button>
          ))}
        </>
      )}
    </dialog>
  );
}
