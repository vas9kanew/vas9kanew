import React, { useEffect, useRef, useState } from "react";
import { address } from "../shared/building.js";
import { housing, term } from "../shared/housing.js";
import { project } from "../shared/houses.js";
import { numberOf, area } from "../shared/building.js";
import { wallet } from "../shared/market.js";
import { districtName, homeRoad } from "../shared/travel.js";
import type { Player } from "../shared/layout.js";
import type { Estate } from "../shared/estate.js";
import "./address.css";

export function Address({
  p,
  ru,
  now,
  busy,
  send,
  inspect,
  close,
}: {
  p: Player;
  ru: boolean;
  now: number;
  busy: boolean;
  send: (c: Estate) => void;
  inspect: (id: number) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [leaving, confirm] = useState(false);
  const [pick, select] = useState(0);
  const rented = !!p.lease || !!p.studioPaid;
  const studioLabel = (id: number) => {
    const { block, floor, door } = address(id);
    return (
      (ru ? "Двор " : "Yard ") +
      block +
      " · " +
      (ru ? "студия №" : "studio #") +
      numberOf(floor, door)
    );
  };
  const [returned, setReturned] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  useEffect(() => {
    if (leaving && !rented) {
      confirm(false);
      setReturned(true);
    }
  }, [rented]);
  useEffect(() => {
    select(0);
    if (rented) setReturned(false);
  }, [p]);
  const t = (r: string, e: string) => (ru ? r : e);
  const { lease: l, payment } = p;
  const { mine, score, bill, beds, comforts } = housing(p);
  const left = Math.max(0, (payment?.until ?? 0) - now);
  const cost = wallet(p);
  const act = (action: Estate["action"], value = 0) =>
    send({ type: "estate", site: l?.site ?? 0, action, value });
  const lang = ru ? "ru" : "en";
  return (
    <dialog
      className="address-book"
      ref={ref}
      onClose={close}
      aria-labelledby="address-title"
    >
      <div className="address-banner">
        <button
          className="close"
          aria-label={t("Закрыть адрес", "Close address")}
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
        <svg className="neighborhood" viewBox="0 0 120 96" aria-hidden="true">
          <path fill="#184e45" d="M2 96Q37 60 120 75V96Z" />
          <path fill="#245d4c" d="M36 78l12-26 12 26zM99 85l10-33 11 33Z" />
          <path fill="#fbcc8a" d="M51 80V52L69 40 87 52V80Z" />
          <path fill="#bb6841" d="M45 53L69 33 93 53Z" />
          <path fill="#ffebbb" d="M77 80V61L90 49 103 61V80Z" />
          <path fill="#8e4934" d="M73 63L90 47 107 63Z" />
          <path
            stroke="#24594d"
            strokeWidth="6"
            strokeLinecap="butt"
            d="M58 57v6m10-6v6m-10 5v6m10-6v6m22-6v12"
          />
          <path fill="#629c77" d="M17 96Q56 66 120 85V96Z" />
          <path fill="#ffdb91" d="M87 79Q59 82 64 96H82Q71 86 94 79Z" />
        </svg>
        <small>
          ⌂　{districtName(homeRoad(p), ru).toUpperCase()} {homeRoad(p)}
        </small>
        <h2 id="address-title">{t("Мой адрес", "My address")}</h2>
        <b>
          {l
            ? t("Дом №", "House #") +
              l.site +
              " · " +
              t("под. ", "entrance ") +
              l.section +
              " · " +
              t("кв. ", "apt. ") +
              numberOf(l.floor, l.door)
            : studioLabel(p.studioUnit ?? p.unit ?? 1)}
        </b>
        <div>
          {rented
            ? mine
              ? t("Собственность", "Owned")
              : t("Аренда", "Renting")
            : t("Бесплатно", "Free")}{" "}
          · {Math.round(area(p.plan!))} {t("м²", "m²")}　•　{t("Мест", "Beds")}{" "}
          {beds}
        </div>
      </div>
      <div className="address-body">
        <h3>
          {t(
            p.lease?.floors === 2 && mine ? "Комфорт этажа" : "Комфорт",
            p.lease?.floors === 2 && mine ? "Floor comfort" : "Comfort",
          )}{" "}
          <strong>{score}%</strong>
        </h3>
        <div className="amenities">
          {[
            t("Спальня", "Bed"),
            t("Холодильник", "Fridge"),
            t("Комод", "Dresser"),
            t("Лампа", "Lamp"),
          ].map((a, i) => (
            <span key={a} data-on={comforts[i]}>
              {comforts[i] ? "✓ " : "○ "}
              {a}
            </span>
          ))}
        </div>
        <p>
          {t(
            "Кровать в кабинете даёт ещё одно место. В каждой спальне учитывается одно место.",
            "A bed in the study adds a place. Each bedroom counts once.",
          )}
        </p>
        <div className="paper">
          <h3>
            {t("Почтовый ящик", "Mailbox")}
            <strong>{cost} ●</strong>
          </h3>
          <div className="bill">
            <span>
              {t("Аренда", "Rent")} {bill.rent}
            </span>
            <span>
              {t("Услуги", "Utilities")} {bill.utilities}
            </span>
            <b>{bill.total} ●</b>
          </div>
          {rented && (
            <p>
              {t(
                "Платёж за услуги финансирует ремонт. Биржа труда → Городские службы.",
                "Utilities fund repairs. Job board → City services.",
              )}
            </p>
          )}
          {!rented ? (
            <p>
              {returned
                ? t("Ключи сданы. Ты дома.", "Keys returned. Welcome home.")
                : t(
                    "После переезда студию можно снять. Бесплатный возврат гарантирован, номер может измениться.",
                    "After moving out, the studio can be rented. You can always return for free, possibly to a different unit.",
                  )}
            </p>
          ) : left > 0 ? (
            <p role="status">
              ✓ {t("Оплачено · чек №", "Paid · receipt #")}
              {payment?.id} · {t("осталось", "left")} {Math.floor(left / 60000)}
              :{String(Math.floor(left / 1000) % 60).padStart(2, "0")}
            </p>
          ) : (
            <button
              disabled={busy || cost < bill.total}
              onClick={() => act("pay", payment?.id ?? 0)}
            >
              {cost < bill.total
                ? t("Недостаточно монет", "Not enough coins")
                : t("Оплатить сутки · ", "Pay for a day · ") +
                  bill.total +
                  " ●"}
            </button>
          )}
          {rented && (
            <p>
              {t("Сутки — ", "One day lasts ")}
              {term / 60000}
              {t(
                " мин. Оплата вручную, без накопления долга и выселения.",
                " min. Manual payments, no debt or eviction.",
              )}
            </p>
          )}
        </div>
        {l && (
          <button disabled={busy} onClick={() => inspect(l.site)}>
            {t("Карточка дома", "Building details")} №{l.site} →
          </button>
        )}
        {rented &&
          !p.hall &&
          !p.upstairs &&
          (leaving ? (
            <div className="paper">
              <p>
                {t(
                  "Освободить жильё? Остаток оплаты не возвращается.",
                  "Release this home? Unused time is not refunded.",
                )}
              </p>
              <button disabled={busy} onClick={() => act("return")}>
                {t("Вернуться в студию", "Return to studio")}
              </button>
              <button className="plain" onClick={() => confirm(false)}>
                {t("Отмена", "Cancel")}
              </button>
            </div>
          ) : (
            <button className="plain" onClick={() => confirm(true)}>
              {t("Вернуться в бесплатную студию", "Return to free studio")}
            </button>
          ))}
        {!!p.owned?.length && (
          <>
            <h3>{t("Мои дома", "My properties")}</h3>
            <div className="lot-links">
              {p.owned.map((id) => (
                <button disabled={busy} key={id} onClick={() => inspect(id)}>
                  №{id}
                </button>
              ))}
            </div>
          </>
        )}
        <h3>
          {t("Свободные квартиры", "Vacancies")}
          <button
            className="refresh"
            disabled={busy}
            aria-label={t("Обновить", "Refresh")}
            onClick={() => act("mail")}
          >
            ↻
          </button>
        </h3>
        {p.studios?.map((id) => (
          <div key={id}>
            <button
              className="listing"
              disabled={busy || !!p.hall || p.upstairs || cost < 8}
              onClick={() => select(id === pick ? 0 : id)}
            >
              <span>
                {studioLabel(id)}
                <small>
                  {t(
                    "Свободно · 36 м² · 8 монет",
                    "Available · 36 m² · 8 coins",
                  )}
                </small>
              </span>
              →
            </button>
            {pick === id && (
              <div className="paper">
                <p>
                  {t(
                    "Аренда 6 + услуги 2 за сутки. Прежнее жильё освободится, без возврата оплаты.",
                    "Rent 6 + utilities 2 per day. Previous home released without refund.",
                  )}
                </p>
                <button
                  disabled={busy}
                  onClick={() =>
                    send({
                      type: "estate",
                      action: "studio",
                      site: 0,
                      value: id,
                    })
                  }
                >
                  {t("Снять студию · 8", "Rent studio · 8")}
                </button>
              </div>
            )}
          </div>
        ))}
        {p.listings?.map((s) => (
          <button
            className="listing"
            key={s.id}
            disabled={busy}
            onClick={() => inspect(s.id)}
          >
            <svg viewBox="0 0 44 48" aria-hidden="true">
              <path fill="#ce8755" d="M2 46V14L22 2L42 14V46Z" />
              <path fill="#ffe4b3" d="M6 46V15H38V46Z" />
              <path
                stroke="#225b51"
                strokeWidth="6"
                strokeLinecap="butt"
                d="M12 19v6m10-6v6m10-6v6M12 30v6m20-6v6M22 34v12"
              />
            </svg>
            <span>
              {project(s.plan).house[lang]} №{s.id}
              <small>
                {s.city ? t("Городской", "City") : t("Частный", "Private")} ·{" "}
                {t("свободно ", "vacant ")}
                {s.free}
              </small>
            </span>
            →
          </button>
        ))}
        {!!(p.page || p.more) && (
          <div className="lot-links">
            <button
              disabled={busy || !p.page}
              onClick={() => act("mail", (p.page ?? 0) - 1)}
            >
              ←
            </button>
            {(p.page ?? 0) + 1}
            <button
              disabled={busy || !p.more}
              onClick={() => act("mail", (p.page ?? 0) + 1)}
            >
              →
            </button>
          </div>
        )}
        {!busy && !p.studios?.length && !p.listings?.length && (
          <p>{t("Сейчас нет объявлений.", "No vacancies right now.")}</p>
        )}
        <p>
          {t(
            "Выбери дом и этаж. Заселиться можно из квартиры или у нужного дома на улице.",
            "Pick a building and floor. Move from home or in front of the destination building.",
          )}
        </p>
      </div>
    </dialog>
  );
}
