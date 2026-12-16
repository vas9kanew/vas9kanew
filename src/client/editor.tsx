import React, { useState, useEffect } from "react";
import { houses, project, detached, blockPlan } from "../shared/houses.js";
import { tariff, atSite } from "../shared/housing.js";
import { wallet } from "../shared/market.js";
import { designs, upgrade, slot, type Estate } from "../shared/estate.js";
import { flat, colors, names } from "../shared/flat.js";
import { districtName } from "../shared/travel.js";
import { district } from "../shared/street.js";
import { area } from "../shared/building.js";
import type { Player } from "../shared/layout.js";
import { Exterior } from "./exterior.js";
import "./estate.css";
export function Editor({
  lang,
  player: p,
  now,
  apply,
  close,
}: {
  lang: "ru" | "en";
  player: Player;
  now: number;
  apply: (cmd: Estate) => void;
  close: () => void;
}) {
  const t = (ru: string, en: string) => (lang === "ru" ? ru : en);
  const [catalog, setCatalog] = useState(!p.site),
    [draft, choose] = useState(designs(0)[0]),
    [cut, show] = useState(false),
    [code, setCode] = useState("");
  const current = p.lease?.site === p.site?.id ? p.lease : undefined;
  const [section, S] = useState(current?.section ?? 1),
    [floor, F] = useState(current?.floor ?? 1),
    [door, D] = useState(current?.door ?? 0);
  const [confirm, setConfirm] = useState("");
  useEffect(() => setConfirm(""), [floor, door, section, catalog, p.site]);
  const [error, warn] = useState(false);
  const [pending, wait] = useState<{
    action: Estate["action"];
    time: number;
    id: number;
    before: Player;
  }>();
  useEffect(() => {
    if (!pending || p === pending.before) return;
    if (
      (JSON.stringify(p.site) === JSON.stringify(pending.before.site) &&
        pending.action !== "stairs" &&
        pending.action !== "open") ||
      (pending.action === "open" && p.site?.id !== pending.id)
    ) {
      warn(true);
      wait(undefined);
      return;
    }
    if ((pending.action === "build" || pending.action === "open") && p.site) {
      setCatalog(false);
      const home = p.lease?.site === p.site.id ? p.lease : undefined;
      S(home?.section ?? 1);
      F(home?.floor ?? 1);
      D(home?.door ?? 0);
    }
    if (
      (pending.action === "move" &&
        p.lease?.site === p.site?.id &&
        p.lease?.door === door &&
        p.lease?.floor === floor &&
        p.lease?.section === section) ||
      (pending.action === "stairs" && p.upstairs !== pending.before.upstairs)
    )
      close();
    wait(undefined);
  }, [p, pending]);
  const site = catalog ? undefined : p.site,
    plan = site?.plan ?? draft,
    solo = detached(plan),
    { house, kind } = project(plan);
  const floors = site?.floors ?? (solo ? 1 : 4),
    sections = site?.sections ?? 1;
  const selected = solo ? plan : blockPlan(kind, door),
    address = slot(section, floor, door);
  const price = tariff(selected, !!site?.mine);
  const key = site?.id + "/" + address;
  const away = !!p.hall && !atSite(p, site?.id ?? 0);
  const closed = site && !site.mine && site.listed === false;
  const home =
    p.lease &&
    p.lease.site === site?.id &&
    p.lease.section === section &&
    p.lease.floor === floor &&
    p.lease.door === door;
  const taken = site?.taken.includes(address),
    full = (p.owned?.length ?? 0) >= 8;
  const run = (action: Estate["action"], value = 0, id = site?.id ?? 0) => {
    warn(false);
    wait({ action, time: now, id, before: p });
    apply({ type: "estate", action, site: id, value });
  };
  function pick(k: number) {
    choose(designs(k)[0]);
    setCatalog(true);
    D(0);
    S(1);
    F(1);
  }
  const rooms = [
    t("Студия", "Studio"),
    t("2 комн.", "2 rooms"),
    t("3 комн.", "3 rooms"),
    t("2 комн.", "2 rooms"),
  ];
  const options = [
    ["facade", t("Фасад", "Facade")],
    ["extend", t("Пристройка", "Extension")],
    ["raise", t("+ Этаж", "+ Floor")],
    ["annex", t("+ Подъезд", "+ Entrance")],
  ] as const;
  const seconds = Math.max(0, Math.ceil(((site?.ready ?? 0) - now) / 1000));
  return (
    <div className="veil">
      <section className="editor estate" role="dialog" aria-modal="true">
        <div className="estate-title">
          <div>
            <small>
              {site
                ? districtName(district(site.id), lang === "ru").toUpperCase() +
                  " " +
                  district(site.id) +
                  " · " +
                  t("УЧАСТОК", "SITE") +
                  " №" +
                  site.id
                : t("АРХИТЕКТУРА", "ARCHITECTURE")}
            </small>
            <h2>{site ? house[lang] : t("Проекты домов", "House plans")}</h2>
          </div>
          <button className="close" onClick={close}>
            ×
          </button>
        </div>
        {!p.hall && (
          <div className="house-tabs">
            <button aria-pressed={catalog && solo} onClick={() => pick(0)}>
              {t("Частные дома", "Houses")}
            </button>
            <button aria-pressed={catalog && !solo} onClick={() => pick(5)}>
              {t("Квартиры", "Apartments")}
            </button>
          </div>
        )}
        {catalog && (
          <div className="house-list">
            {houses.map(
              (h, k) =>
                k < 5 === solo && (
                  <button
                    key={k}
                    aria-pressed={k === kind}
                    onClick={() => pick(k)}
                  >
                    {h[lang]}
                  </button>
                ),
            )}
          </div>
        )}
        <div className="maquette">
          <Exterior
            plan={selected}
            cut={cut}
            levels={floors}
            sections={sections}
            building={!!site?.ready}
          />
          <small>
            {site?.ready
              ? t("Строительство", "Construction")
              : t("↔ Вращайте", "↔ Rotate")}
          </small>
          <button onClick={() => show(!cut)}>
            {cut ? t("Фасад", "Exterior") : t("Разрез", "Cutaway")}
          </button>
        </div>
        <div className="spec">
          <b>
            {solo ? house[lang] : rooms[door]} ·{" "}
            {Math.round(area(selected) * (solo ? floors : 1))} {t("м²", "m²")}
          </b>
          <span>
            {floors} {t("эт.", "fl.")}
            {!solo && " · " + sections + t(" под.", " ent.")}
          </span>
        </div>
        {cut && (solo || door !== 0) && (
          <div className="room-key">
            {flat(selected).map((c) => (
              <span key={c.id}>
                <i style={{ background: colors[c.id] }} />
                {names[lang][c.id]}
              </span>
            ))}
          </div>
        )}
        {solo && catalog && (
          <div className="outlines">
            {designs(kind).map((id, i) => (
              <button
                key={id}
                aria-pressed={id === plan}
                onClick={() => choose(id)}
              >
                <svg
                  aria-hidden="true"
                  viewBox="-4 -10 26 26"
                  width="32"
                  height="32"
                >
                  {flat(id).map((c) => (
                    <path
                      key={c.id}
                      d={`M${c.x - 2.85} ${c.z - 2.85 - c.left} L${c.x + 2.85} ${c.z - 2.85 - c.right} V${c.z + 2.85} H${c.x - 2.85} Z`}
                    />
                  ))}
                </svg>
                {t("План ", "Plan ") + String.fromCharCode(65 + i)}
              </button>
            ))}
          </div>
        )}
        {!solo && (
          <>
            {site && (
              <div className="house-list">
                {Array.from({ length: sections }, (_, i) => (
                  <button
                    key={i}
                    aria-pressed={section === i + 1}
                    onClick={() => S(i + 1)}
                  >
                    {t("Подъезд ", "Entry ")}
                    {i + 1}
                  </button>
                ))}
                {Array.from({ length: floors }, (_, i) => (
                  <button
                    key={i}
                    aria-pressed={floor === i + 1}
                    onClick={() => F(i + 1)}
                  >
                    {i + 1}
                    {t(" эт.", "F")}
                  </button>
                ))}
              </div>
            )}
            <div className="upgrades">
              {rooms.map((r, i) => (
                <button
                  key={i}
                  aria-pressed={door === i}
                  onClick={() => {
                    D(i);
                    show(true);
                  }}
                >
                  {r}
                  <small>
                    {floor * 100 + i + 1}
                    {site?.taken.includes(slot(section, floor, i)) ? " •" : ""}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
        {catalog ? (
          <p>
            {solo
              ? t(
                  "По проекту доступны пристройка, отделка и второй этаж.",
                  "Approved options include an extension, facade and upper floor.",
                )
              : t(
                  "По 4 квартиры на этаже. Расширение до 6 этажей и 2 подъездов.",
                  "Four homes per floor. Up to 6 floors and 2 entrances.",
                )}
          </p>
        ) : site?.ready ? (
          <progress value={Math.max(0, 4000 - site.ready + now)} max={4000} />
        ) : site?.mine && !p.hall ? (
          <>
            <p>
              {options.some(([a]) => upgrade(site, a))
                ? t("Разрешённые улучшения", "Approved upgrades")
                : t("Все улучшения выполнены", "All upgrades completed")}
            </p>
            <div className="upgrades">
              {options.map(
                ([a, label]) =>
                  upgrade(site, a) && (
                    <button key={a} onClick={() => run(a)}>
                      {label}
                    </button>
                  ),
              )}
            </div>
          </>
        ) : (
          <p>
            {t(
              "Только застройщик может менять дом.",
              "Only the developer can upgrade this building.",
            )}
          </p>
        )}
        {site && site.mine && !site.ready && !solo && (
          <>
            <p>
              {t("Студий у работников", "Studios rented by workers")} ·{" "}
              {site.workers?.length ?? 0} / {site.floors * site.sections}
            </p>
            <div className="let-controls">
              <button
                disabled={!!pending}
                onClick={() => run("list", site.listed ? 0 : 1)}
              >
                {site.listed
                  ? t("Приостановить сдачу", "Pause rentals")
                  : t("Открыть сдачу", "List apartments")}
              </button>
              <button
                disabled={!!pending || !site.income}
                onClick={() => run("withdraw")}
              >
                {t("Забрать доход", "Collect rent")} · {site.income ?? 0} ●
              </button>
            </div>
          </>
        )}
        <div className="house-list">
          {Array.from(
            new Set([...(p.owned ?? []), p.lease?.site, p.site?.id]),
          ).map(
            (id) =>
              id && (
                <button
                  key={id}
                  aria-pressed={id === site?.id}
                  onClick={() => run("open", 0, id)}
                >
                  №{id}
                  {id === p.lease?.site ? " ⌂" : ""}
                </button>
              ),
          )}
          <input
            inputMode="numeric"
            placeholder={t("№ дома", "Site ID")}
            value={code}
            onChange={(e) =>
              setCode(e.target.value.replace(/\D/g, "").slice(0, 9))
            }
          />
          <button
            onClick={() => run("open", 0, Number(code) || site?.id)}
            disabled={!Number(code) && !site}
          >
            {code ? t("Найти", "Find") : t("Обновить", "Refresh")}
          </button>
        </div>
        {(error || (pending && now - pending.time > 1800)) && (
          <p>
            {t(
              "Изменение не подтверждено. Проверьте номер и доступность.",
              "No confirmation. Check the number and availability.",
            )}
          </p>
        )}
        <div className="move">
          {site && !site.ready && !taken && !closed && (
            <div className="terms">
              {t("Аренда", "Rent")} {price.rent} + {t("услуги", "utilities")}{" "}
              {price.utilities} ● / {t("сутки", "day")} ·{" "}
              {t("Баланс", "Balance")} {wallet(p)} ●
              {confirm === key && (
                <p>
                  {t(
                    "Оплата за 24 мин. Остаток за прежнее жильё не возвращается. Мебель сохранится.",
                    "Pay now for 24 min. Previous lease ends without refund. Incompatible furnishings stay saved.",
                  )}{" "}
                  <b>
                    {t("Останется", "Remaining")} {wallet(p) - price.total} ●
                  </b>
                </p>
              )}
            </div>
          )}
          {catalog ? (
            <button
              className="action"
              disabled={full}
              onClick={() => run("build", draft)}
            >
              {full
                ? t("Лимит участков", "Site limit")
                : t("Начать стройку · 4 с", "Start building · 4 s")}
            </button>
          ) : site?.ready ? (
            <button
              className="action"
              disabled={seconds > 0 || !site.mine || !!p.hall}
              onClick={() => run("finish")}
            >
              {seconds
                ? t("Строится · ", "Building · ") + seconds
                : t("Сдать дом", "Commission building")}
            </button>
          ) : home && solo && floors === 2 && !p.hall ? (
            <button className="action" onClick={() => run("stairs")}>
              {p.upstairs
                ? t("На первый этаж", "Go downstairs")
                : t("На второй этаж", "Go upstairs")}
            </button>
          ) : (
            <button
              className="action"
              disabled={
                !!pending ||
                !!taken ||
                !!closed ||
                away ||
                p.upstairs ||
                wallet(p) < price.total
              }
              onClick={() =>
                confirm === key ? run("move", address) : setConfirm(key)
              }
            >
              {home
                ? t("Вы дома", "Your home")
                : taken
                  ? site?.workers?.includes(address)
                    ? t("Живёт работник", "Worker tenant")
                    : t("Занято", "Occupied")
                  : p.upstairs
                    ? t("Сначала спуститесь", "Go downstairs first")
                    : closed
                      ? t("Сдача закрыта", "Not listed")
                      : away
                        ? t("Подойдите к дому", "Approach the building")
                        : wallet(p) < price.total
                          ? t("Недостаточно монет", "Insufficient funds")
                          : confirm === key
                            ? t("Подтвердить · ", "Confirm · ") +
                              price.total +
                              " ●"
                            : (site?.mine
                                ? t("Заселиться", "Move in")
                                : t("Снять квартиру", "Rent apartment")) +
                              " · " +
                              price.total +
                              " ●"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
