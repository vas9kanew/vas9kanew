import { coolerLimit } from "../shared/gear.js";
import { dailyCalories } from "../shared/life.js";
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
  calories,
  limit,
  busy,
  eat,
  stock,
  unpack,
  provision,
  provisions,
  close,
}: {
  ru: boolean;
  nutrition: Nutrition;
  calories: number;
  limit: number;
  busy: boolean;
  eat: (food: Food, index: number) => void;
  stock?: import("../shared/market.js").Stock;
  unpack?: () => void;
  provision?: (food: Food) => void;
  provisions: Food[];
  close: () => void;
}) {
  const [away, choose] = React.useState(false);
  const portable = !provision;
  const needs = vitaminNeeds(nutrition.activity);
  const missing = missingVitamins(nutrition);
  const satiety = Math.round((100 * calories) / limit);
  const format = new Intl.NumberFormat(ru ? "ru-RU" : "en-US", {
    maximumFractionDigits: 0,
  });
  const unit = ru ? "ккал" : "kcal";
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
        <h2 id="fridge-title">
          {portable
            ? ru
              ? "Мини-холодильник"
              : "Cooler"
            : ru
              ? "Холодильник"
              : "Fridge"}
        </h2>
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
        <div className="calorie-line">
          <span>
            {format.format(calories)} / {format.format(limit)} {unit}
          </span>
          <span>
            {format.format(dailyCalories)} {ru ? "ккал/сутки" : "kcal/day"}
          </span>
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
      {provision && (
        <div className="mode">
          <button aria-pressed={!away} onClick={() => choose(false)}>
            {ru ? "Поесть" : "Eat"}
          </button>
          <button aria-pressed={away} onClick={() => choose(true)}>
            {ru ? "С собой" : "Take away"} · {provisions.length}/{coolerLimit}
          </button>
        </div>
      )}
      <div className="dish-heading">
        <h3>
          {ru ? "Блюда" : "Meals"}
          {portable && ` · ${provisions.length}/${coolerLimit}`}
        </h3>
        <span>
          {away
            ? provisions.length >= coolerLimit
              ? ru
                ? "Нет места"
                : "Full"
              : ru
                ? "В мини-холодильник"
                : "Pack in cooler"
            : satiety === 100
              ? ru
                ? "Можно пополнить витамины"
                : "You can top up vitamins"
              : ru
                ? "Ккал за порцию"
                : "Kcal per serving"}
        </span>
      </div>
      <div className="fridge-products">
        {unpack && provisions.length > 0 && (
          <button className="unpack" disabled={busy} onClick={unpack}>
            {ru ? "Переложить домой" : "Unpack cooler"} · {provisions.length}
          </button>
        )}
        {stock && (
          <small>
            {ru
              ? "Пополнить запасы можно в лавке на улице"
              : "Restock at the street market"}
          </small>
        )}
        {portable && !provisions.length && (
          <p className="cooler-empty">
            {ru
              ? "Пока пусто. Дома открой холодильник и выбери «С собой»."
              : "Empty. Select Take away at your home fridge."}
          </p>
        )}
        {(portable ? provisions : productIds).map((id, index) => {
          const product = foods[id];
          const gain = meal(nutrition, id).calories;
          return (
            <button
              key={id + index}
              type="button"
              disabled={
                busy ||
                stock?.[id] === 0 ||
                (away && provisions.length >= coolerLimit)
              }
              onClick={() =>
                away && provision ? provision(id) : eat(id, index)
              }
            >
              <Dish id={id} />
              <div className="dish-info">
                <strong>
                  {portable && (ru ? "Съесть · " : "Eat · ")}
                  {ru ? product.ru : product.en}
                  {stock && " × " + stock[id]}
                </strong>
                <div className="tags">
                  {product.vitamins.map((v) => (
                    <span key={v} data-vit={v} data-low={missing.includes(v)}>
                      {ru ? vitaminNames[v] : v}
                    </span>
                  ))}
                </div>
              </div>
              <b className="gain">
                {gain} {unit}
              </b>
            </button>
          );
        })}
      </div>
    </dialog>
  );
}
