import React, { useState, useEffect, useRef } from "react";
import { Day, clock } from "./day.js";
import { fullness } from "../shared/day.js";
import { today } from "../shared/street.js";
import { ReleasePanel, Result } from "./relief.js";
import { standing, type Release } from "../shared/relief.js";
import { Portrait } from "./inventory.js";
import { spawn, type Player } from "../shared/layout.js";
import { gear } from "../shared/gear.js";
import { foods, type Food } from "../shared/food.js";
import { validName } from "../shared/intro.js";
import { pantry, products, wallet } from "../shared/market.js";
import { PersonalBed } from "./lodging.js";
import { quarters } from "../shared/lodging.js";
import { housing } from "../shared/housing.js";
import { districtName, homeRoad } from "../shared/travel.js";
import { roles } from "../shared/work.js";
import {
  candidates,
  phase,
  jobs,
  stages,
  type Job,
  type TeamCommand,
} from "../shared/team.js";
import "./team.css";
export function Team({
  p,
  now,
  ru,
  busy,
  close,
  send,
}: {
  p: Player;
  now: number;
  ru: boolean;
  busy: boolean;
  close: () => void;
  send: (c: TeamCommand | Release) => void;
}) {
  const t = (a: string, b: string) => (ru ? a : b),
    lang = ru ? "ru" : "en";
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const m = p.member,
    d = m?.duty,
    stock = pantry(p),
    beds = housing(p).beds;
  const [name, rename] = useState(t("Мика", "Mika")),
    [look, pick] = useState(0),
    [job, select] = useState<Job>("pack"),
    [delay, defer] = useState(0),
    [food, choose] = useState<Food>(
      products.find((x) => stock[x] > 0) ?? "oats",
    );
  const meal = stock[food] > 0 ? food : products.find((x) => stock[x] > 0);
  const title = (j: Job) =>
    j === "pack" || j === "till" ? roles[j][lang] : foods[j][lang];
  const road = d?.shift.road ?? homeRoad(p),
    bed = quarters(p, now + delay * 1000),
    fee = bed.fee,
    role = job === "till" ? roles.till : roles.pack;
  const seconds = (end: number) =>
    Math.max(0, Math.ceil((end - now) / 1000)) + t(" с", " s");
  const step = d ? phase(d, now) : 0;
  const auto = m?.auto,
    trust = standing(m?.retailRecord, road);
  const reason = {
    window: t("Отдых до следующего выхода", "Resting until next slot"),
    sleep: t("Отдых до следующего дня", "Resting until tomorrow"),
    room: t("Нужна кровать дома", "Bed required"),
    work: t("Поиск оплачиваемой смены", "Seeking paid work"),
    food: t("Ожидание продуктов", "Waiting for food"),
    fund: t(
      "Нужны монеты на жильё или еду",
      "Funds needed for food or lodging",
    ),
    training: t("Обучение", "Training"),
    rest: t("Перерыв", "Break"),
  };
  const labels = ru
    ? [
        "Ожидание",
        "Обед",
        "Дорога в лавку",
        "На смене",
        "Дорога домой",
        "Отдых",
        "Смена завершена",
      ]
    : [
        "Waiting",
        "Lunch",
        "To market",
        "Working",
        "Returning",
        "Resting",
        "Shift complete",
      ];
  const errors = {
    trust: t(
      "Завершите две смены подряд для восстановления доверия.",
      "Complete two consecutive shifts to regain trust.",
    ),
    room: t("Нужна кровать для героя.", "Your hero needs a bed."),
    food: t("В холодильнике нет этой еды.", "No such meal in the fridge."),
    fund: t("В лавке нет денег на смену.", "Insufficient market funds."),
    busy: t(
      "Вакансия занята. Выберите другое время.",
      "Shift taken. Try another time.",
    ),
    kitchen: t(
      "Проверьте кухню в домашнем квартале, её кассу и свободные заказы.",
      "Check your home kitchen, cash and available orders.",
    ),
    skill: t(
      "Сначала завершите обучение и нужные смены.",
      "Finish training and required shifts first.",
    ),
    rent: t("Проверьте жильё и баланс.", "Check beds and wallet."),
  };
  return (
    <dialog
      ref={ref}
      className="team"
      onClose={close}
      aria-label={t("Моя команда", "My team")}
    >
      <div className="team-top">
        <b>{t("Моя команда", "My team")}</b>
        <span>{wallet(p)} 🪙</span>
        <button
          aria-label={t("Закрыть команду", "Close team")}
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
      </div>
      <div className="team-scroll">
        <div className="team-bio">
          <Portrait
            player={{
              ...spawn,
              gear: { ...gear(spawn), look: candidates[m?.look ?? look] },
            }}
          />
          <div>
            <small>{t("СЛОТ", "SLOT")} 01 / 01</small>
            <h2>{m?.name ?? t("Первый клон", "First clone")}</h2>
            {m ? (
              <>
                <b>
                  {p.repair?.clone
                    ? t("Мастер", "Technician")
                    : p.production?.clone
                      ? t("Оператор", "Operator")
                      : p.haul?.clone
                        ? t("Курьер", "Courier")
                        : m.experience >= 2
                          ? t("Кассир", "Cashier")
                          : m.trainedAt && now >= m.trainedAt
                            ? t("Упаковщик", "Packer")
                            : t("Стажёр", "Trainee")}
                </b>
                <p>
                  {t("Смен", "Shifts")} · {m.experience}
                  <br />
                  {t("Получено", "Collected")} · {m.earned} 🪙
                </p>
              </>
            ) : (
              <div className="team-picks">
                {candidates.map((_, i) => (
                  <button
                    key={i}
                    aria-pressed={look === i}
                    onClick={() => pick(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="team-town">
          {districtName(road, ru)} · {road}
          <span>
            {t("Кроватей", "Beds")} · {beds}
          </span>
        </div>
        <div className="team-body">
          {d && (
            <ReleasePanel
              key={d.shift.id}
              s={d.shift}
              clone
              book={m?.retailRecord}
              now={now}
              ru={ru}
              busy={busy}
              send={send}
              failed={p.noCover}
            />
          )}
          {!d &&
            m?.retailRecord?.exit &&
            (!m.last || m.last.shift.id < m.retailRecord.exit.id) && (
              <Result book={m.retailRecord} ru={ru} />
            )}
          {m && <PersonalBed p={p} now={now} busy={busy} ru={ru} send={send} />}
          {m && (
            <section className="autonomy" data-on={!!auto}>
              <b>
                {auto
                  ? t("Самостоятельный режим", "Self-managed")
                  : t("Доверить распорядок", "Delegate schedule")}
              </b>
              <p>
                {auto
                  ? t("Авторасходы", "Auto expenses") +
                    " · " +
                    (m.spent ?? 0) +
                    " 🪙"
                  : t(
                      "До 3 рейсов или смен за сутки, даже офлайн. Сначала рейсы, затем цеха, потом лавка. Если смена недоступна, клон ищет ремонт дома, затем идёт пешком на смену в соседний квартал. Расходы только в лавке. Обед из холодильника или покупка до 6 монет. Общежитие до 3 монет за смену. Доход поступает автоматически.",
                      "Up to 3 jobs per game day, even offline. Deliveries, then plants, then shop shifts. If unavailable, look for repairs then walk to another district for work. Shop costs only: One meal from home or up to 6 coins at the shop. Lodging up to 3 per shift. Automatic payout.",
                    )}
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  send({ type: "team", action: "automatic", enabled: !auto })
                }
              >
                {auto
                  ? t("Перейти на ручной режим", "Switch to manual")
                  : t("Включить авторежим", "Enable auto")}
              </button>
            </section>
          )}
          {m && (
            <Day
              diary={m.diary}
              now={now}
              ru={ru}
              cash={wallet(p)}
              rent={quarters(p, now).fee}
              goal={
                fullness(m.diary, now) < 45
                  ? t("Выберу сытный обед", "Prioritising a filling meal")
                  : m.experience < 2
                    ? t("Цель — освоить кассу", "Goal · cashier") +
                      " · " +
                      m.experience +
                      "/2"
                    : t(
                        "Касса доступна · ищу выгодную работу",
                        "Cashier trained · prefer better pay",
                      )
              }
              next={
                auto
                  ? clock(auto.next) +
                    " · " +
                    (auto.reason
                      ? reason[auto.reason]
                      : t("Следующее решение", "Next decision"))
                  : t("Ручное управление", "Manual control")
              }
            >
              <button
                disabled={busy}
                aria-pressed={!!m.rhythm}
                onClick={() =>
                  send({ type: "team", action: "rhythm", enabled: !m.rhythm })
                }
              >
                {m.rhythm
                  ? t("✓ По расписанию", "✓ Scheduled")
                  : t("Быстрый режим", "Quick mode")}{" "}
                · {t("Сменить", "Change")}
              </button>
              <div className="day25-label">
                {t("Автозадания", "Auto jobs")} ·{" "}
                {m.daily?.day === today(now) ? m.daily.count : 0}/3
              </div>
              <div className="day25-label">
                {t(
                  "По расписанию — выходы с 07:00, 12:00 и 17:00. С 22:00 сон. При голоде можно перекусить из холодильника. Быстрый режим — пауза 10 с.",
                  "Scheduled starts from 07:00, 12:00 and 17:00. Sleep from 22:00. May snack from the fridge when hungry. Quick mode takes 10 s breaks.",
                )}
              </div>
            </Day>
          )}
          {p.teamError && <p role="alert">{errors[p.teamError]}</p>}
          {!m ? (
            <>
              <label>
                {t("Имя клона", "Clone name")}
                <input
                  maxLength={18}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <p>
                {t(
                  "Один бесплатный слот. После приглашения имя и облик закрепятся. Обучение займёт 10 секунд.",
                  "One free slot. Name and look are permanent. Training takes 10 seconds.",
                )}
              </p>
              <button
                disabled={busy || !validName(name)}
                onClick={() =>
                  send({ type: "team", action: "invite", look, name })
                }
              >
                {t("Пригласить", "Invite")}
              </button>
            </>
          ) : p.repair?.clone ? (
            <div className="team-card">
              <b>
                {t("Ремонт", "Repair")} №{p.repair.id}
              </b>
              <p>
                {seconds(p.repair.end)} · +{p.repair.wage} 🪙
              </p>
            </div>
          ) : p.production?.clone ? (
            <>
              <h3>
                {t("Смена в цехе", "Plant shift")} №{p.production.id}
              </h3>
              <p>
                {seconds(p.production.end)} · +{p.production.wage} 🪙
              </p>
            </>
          ) : p.haul?.clone ? (
            <>
              <h3>
                {t("Доставка", "Delivery")} №{p.haul.id}
              </h3>
              <p>
                {seconds(p.haul.end)} · +{p.haul.fee} 🪙
              </p>
            </>
          ) : auto && !d ? (
            <>
              <h3>
                {auto.reason
                  ? reason[auto.reason]
                  : t("Подбирает работу", "Finding work")}
              </h3>
              <p>
                {t("Следующее решение", "Next decision")} · {seconds(auto.next)}
              </p>
              {m.last &&
                (!m.retailRecord?.exit ||
                  m.last.shift.id > m.retailRecord.exit.id) && (
                  <p className="team-report">
                    {title(m.last.job)} · +{m.last.shift.wage} 🪙 ·{" "}
                    {foods[m.last.food][lang]}
                  </p>
                )}
            </>
          ) : !m.trainedAt || now < m.trainedAt ? (
            <>
              <h3>{t("Школа упаковки", "Packing school")}</h3>
              <p>
                {t(
                  "Первый курс открывает смены в лавке и на вашей кухне. После двух смен можно работать кассиром.",
                  "Train for market and kitchen shifts. Two completed shifts unlock cashier work.",
                )}
              </p>
              {m.trainedAt ? (
                <>
                  <progress max={10000} value={10000 - m.trainedAt + now} />
                  <b>
                    {t("До выпуска", "Graduating in")} · {seconds(m.trainedAt)}
                  </b>
                </>
              ) : (
                <button
                  disabled={busy}
                  onClick={() => send({ type: "team", action: "train" })}
                >
                  {t("Начать обучение · 10 с", "Start training · 10 s")}
                </button>
              )}
            </>
          ) : d ? (
            <>
              <h3>
                {d.walk
                  ? t("Пешком · ", "Walk · ") + districtName(road, ru) + " · "
                  : ""}
                {title(d.job)} · +{d.shift.wage} 🪙
              </h3>
              <div className="team-route">
                {labels.map((l, i) =>
                  i === 0 && step > 0 ? null : (
                    <div
                      key={i}
                      data-state={
                        i === step ? "now" : i < step ? "past" : "next"
                      }
                    >
                      <b>
                        {i < step ? "✓" : i === step ? "●" : "○"}　{l}
                      </b>
                      <span>
                        {step === i && i < 6
                          ? seconds(stages(d)[i])
                          : i === 1
                            ? foods[d.food][lang]
                            : i === 3
                              ? "+" + d.shift.wage
                              : i === 5 && d.fee
                                ? "−" + d.fee
                                : ""}
                      </span>
                    </div>
                  ),
                )}
              </div>
              <p>
                {t(
                  "График продолжится после выхода. Смена и жильё уже зарезервированы.",
                  "Schedule continues offline. Work and lodging reserved.",
                )}
              </p>
              {auto ? (
                <p className="team-report">
                  {t(
                    "Зарплата поступит после отдыха.",
                    "Pay arrives after rest.",
                  )}
                </p>
              ) : (
                <button
                  disabled={busy || step !== 6}
                  onClick={() => send({ type: "team", action: "collect" })}
                >
                  {t("Собрать доход", "Collect earnings")} · {d.shift.wage} 🪙
                </button>
              )}
            </>
          ) : (
            <>
              {m.last &&
                (!m.retailRecord?.exit ||
                  m.last.shift.id > m.retailRecord.exit.id) && (
                  <p className="team-report">
                    {t("Последняя смена", "Last shift")} · {title(m.last.job)}
                    <br />
                    {t("Зарплата", "Wage")} +{m.last.shift.wage} ·{" "}
                    {t("Жильё", "Lodging")} −{m.last.fee} ·{" "}
                    {foods[m.last.food][lang]}
                  </p>
                )}
              <p>
                {t("Доверие лавки", "Market trust")} · {trust.trust}{" "}
                {trust.recovery > 0 &&
                  t(
                    " · До кассы полных смен: ",
                    " · Full shifts to unlock cashier: ",
                  ) + trust.recovery}
              </p>
              <h3>{t("Расписание", "Schedule")}</h3>
              <label>
                {t("Работа", "Job")}
                <select
                  value={job}
                  onChange={(e) => select(e.target.value as Job)}
                >
                  {jobs.map((j) => (
                    <option
                      key={j}
                      value={j}
                      disabled={
                        j === "till" && (m.experience < 2 || trust.recovery > 0)
                      }
                    >
                      {j === "pack" || j === "till"
                        ? t("Лавка", "Market")
                        : t("Своя кухня", "My kitchen")}{" "}
                      · {title(j)}
                      {j === "till" && m.experience < 2
                        ? t(" (2 смены)", " (2 shifts)")
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
              {job === "vegetables" || job === "fish" ? (
                <p>
                  {t(
                    "Нужна открытая кухня в этом квартале. Готовую партию сдайте через «Моё дело».",
                    "Open a kitchen here first. Deliver the batch in Business.",
                  )}
                </p>
              ) : null}
              <label>
                {t("Обед из холодильника", "Meal from fridge")}
                <select
                  value={meal ?? ""}
                  disabled={!meal}
                  onChange={(e) => choose(e.target.value as Food)}
                >
                  {!meal && <option value="">{t("Нет еды", "Empty")}</option>}
                  {products
                    .filter((f) => stock[f] > 0)
                    .map((f) => (
                      <option value={f} key={f}>
                        {foods[f][lang]} × {stock[f]}
                      </option>
                    ))}
                </select>
              </label>
              <div className="team-picks">
                {[0, 30].map((n) => (
                  <button
                    key={n}
                    aria-pressed={delay === n}
                    onClick={() => defer(n)}
                  >
                    {n ? t("Через 30 с", "In 30 s") : t("Сейчас", "Now")}
                  </button>
                ))}
              </div>
              <p>
                {!beds
                  ? errors.room
                  : fee
                    ? t("Общежитие на цикл", "Hostel per cycle") +
                      " −" +
                      fee +
                      " 🪙"
                    : bed.room !== undefined
                      ? t("Своя спальня · бесплатно", "Spare bedroom · free")
                      : t("Общежитие оплачено", "Dorm paid")}
                <br />
                {t(
                  "Обед, дорога, смена и отдых",
                  "Meal, commute, work and rest",
                )}{" "}
                · {role.seconds + 25}
                {t(" с", " s")}
              </p>
              <button
                disabled={
                  busy ||
                  !beds ||
                  !meal ||
                  wallet(p) < fee ||
                  (job === "till" && trust.recovery > 0)
                }
                onClick={() =>
                  meal &&
                  send({
                    type: "team",
                    action: "assign",
                    food: meal,
                    delay,
                    job,
                    rent: !!fee,
                  })
                }
              >
                {t("Назначить смену", "Assign shift")} · +{role.wage} 🪙
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
