import { Dish } from "./dish.js";
import React, { useEffect, useRef } from "react";
import {
  foods,
  vitamins,
  vitaminNeeds,
  missingVitamins,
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
  const needs = vitaminNeeds(nutrition.activity);
  const missing = missingVitamins(nutrition);
  const satiety = Math.round(100 - hunger);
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
      <section className="reserves">
        <div className="satiety">
          {ru ? "Сытость" : "Satiety"}{" "}
          <div className="track">
            <i style={{ width: satiety + "%" }} />
          </div>
          <b>{satiety}%</b>
        </div>
        <div className="vitamins">
          {vitamins.map((v) => {
            const amount = nutrition.nutrients[v],
              low = missing.includes(v);
            const label = ru ? vitaminNames[v] : v;
            return (
              <div key={v} data-vit={v} data-low={low}>
                <b>{label}</b>
                <div
                  className="track"
                  role="meter"
                  aria-label={(ru ? "Витамин " : "Vitamin ") + label}
                  aria-valuenow={Math.round(amount)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: amount + "%" }} />
                  <em style={{ left: needs[v] + "%" }} />
                </div>
                <span>
                  {low ? Math.floor(amount) : Math.ceil(amount)} /{" "}
                  {Math.ceil(needs[v])}
                </span>
                {low && <strong>−{Math.ceil(needs[v] - amount)}</strong>}
              </div>
            );
          })}
        </div>
        <div className="vit-caption">
          {ru ? "Запас / норма витаминов" : "Vitamin reserve / target"}
        </div>
      </section>
      <div className="dish-heading">
        <h3>{ru ? "Блюда" : "Meals"}</h3>
        <span>
          {hunger < 15
            ? ru
              ? "Герой уже сыт"
              : "Already full"
            : ru
              ? "Прибавка к сытости"
              : "Satiety gain"}
        </span>
      </div>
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
              <Dish id={id} />
              <div className="dish-info">
                <strong>{ru ? product.ru : product.en}</strong>
                <div className="tags">
                  {product.vitamins.map((v) => (
                    <span key={v} data-vit={v} data-low={missing.includes(v)}>
                      {ru ? vitaminNames[v] : v}
                    </span>
                  ))}
                </div>
              </div>
              <b className="gain">+{gain}%</b>
            </button>
          );
        })}
      </div>
    </dialog>
  );
}
