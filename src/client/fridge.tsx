import React, { useEffect, useRef } from "react";
import {
  foods,
  meal,
  vitaminNames,
  type Food,
  type Nutrition,
} from "../shared/food.js";

const productIds = Object.keys(foods) as Food[];
export function Fridge({
  ru,
  nutrition,
  hunger,
  busy,
  eat,
  close,
}: {
  ru: boolean;
  nutrition: Nutrition;
  hunger: number;
  busy: boolean;
  eat: (food: Food) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="fridge-menu"
      aria-labelledby="fridge-title"
      onClose={close}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
    >
      <div className="fridge-heading">
        <h2 id="fridge-title">{ru ? "Холодильник" : "Fridge"}</h2>
        <button
          aria-label={ru ? "Закрыть меню" : "Close menu"}
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
      </div>
      <p>
        {ru ? "Сытость" : "Satiety"} · {Math.round(100 - hunger)}%
      </p>
      {hunger < 15 && (
        <p>{ru ? "Герой уже сыт." : "Your character is already full."}</p>
      )}
      <div className="fridge-products">
        {productIds.map((id) => {
          const product = foods[id];
          const gain = Math.min(
            Math.round(hunger),
            meal(nutrition, id).satiety,
          );
          return (
            <button
              key={id}
              type="button"
              disabled={busy || hunger < 15}
              onClick={() => eat(id)}
            >
              <strong>{ru ? product.ru : product.en}</strong>
              <small>
                {ru ? "Витамины" : "Vitamins"}{" "}
                {product.vitamins
                  .map((v) => (ru ? vitaminNames[v] : v))
                  .join(" · ")}
              </small>
              <span>
                +{gain}% {ru ? "к сытости" : "satiety"}
              </span>
            </button>
          );
        })}
      </div>
    </dialog>
  );
}
