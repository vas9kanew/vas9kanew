import React, { useState, useEffect, useRef } from "react";
import { Portrait } from "./inventory.js";
import {
  residents,
  jobs,
  progress,
  type LobbyData,
  type Job,
} from "../shared/intro.js";
import { spawn, type Player } from "../shared/layout.js";
import { gear } from "../shared/gear.js";
import { language } from "./locale.js";
import "./lobby.css";

async function request(action: string, data: object = {}) {
  const res = await fetch("/lobby", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw res.status;
  return res;
}
function Village() {
  return (
    <svg
      className="village"
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <circle cx="290" cy="352" r="92" fill="#fff1ba" />
      <path d="M0 510Q260 260 600 490T1440 390V900H0" fill="#b2a18c" />
      <path d="M0 510Q310 650 640 428T1440 500V900H0" fill="#718b80" />
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          transform={`translate(${-i * 57} ${515 + 120 * i})`}
          fill={["#54746c", "#385c57", "#203f40"][i]}
        >
          {Array.from({ length: 22 }, (_, n) => (
            <g
              key={n}
              transform={`translate(${n * 79} ${Math.sin(n * 2 + i) * 31}) scale(${0.65 + 0.25 * i + (n % 3) * 0.16})`}
            >
              {n % 3 === i ? (
                <>
                  <path d="M-7 60V-26H7V60ZM-36 18L0-108L36 18Z" />
                  <path d="M-29-18L0-125L29-18Z" />
                </>
              ) : (
                <>
                  <path d="M-49 86V-12L0-57L49-12V86ZM21-29V-60H33V-23Z" />
                  <path
                    d="M-28 6h10v15h-10zm15 0h10v15h-10zM16 6h15v15H16z"
                    fill={n % 4 ? "#ffd898" : "#fff4ce"}
                  />
                </>
              )}
            </g>
          ))}
          <path d="M0 27H1600V430H0Z" />
        </g>
      ))}
    </svg>
  );
}
export function Lobby({
  enter,
}: {
  enter: (slot: number, scope: string) => void;
}) {
  const [ru, setRu] = useState(
    language(localStorage.lang, navigator.language) === "ru",
  );
  const t = (a: string, b: string) => (ru ? a : b);
  const [data, show] = useState<LobbyData | null>(null),
    [slot, pick] = useState(0),
    [busy, lock] = useState(true),
    [error, warn] = useState("");
  const [mode, form] = useState<"login" | "register" | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const profile = data?.profiles.find((v) => v.slot === slot);
  const person = residents[slot];
  const label = person.name[ru ? 0 : 1];
  async function run(action: string, fields: object = {}) {
    lock(true);
    warn("");
    try {
      if (action === "start" || action === "logout") {
        if (action === "logout") await request("logout");
        const session = await fetch("/session", {
          method: "POST",
          signal: AbortSignal.timeout(12000),
        });
        if (!session.ok) throw session.status;
      } else await request(action, fields);
      if (action === "choose") {
        enter(slot, data!.scope);
        return;
      }
      const list = await request("list");
      const current: LobbyData = await list.json();
      if ((action === "login" || action === "register") && !current.account)
        throw "cookies";
      show(current);
      pick(0);
      modal.current?.close();
      form(null);
    } catch (code) {
      warn(
        code === "cookies"
          ? t(
              "Для входа разреши cookie или открой игру в отдельной вкладке.",
              "Enable cookies or open the game in a separate tab.",
            )
          : code === 409
            ? t("Этот логин уже занят.", "That username is taken.")
            : code === 401
              ? t(
                  "Проверь логин и пароль или выйди из старой сессии.",
                  "Check your credentials or sign out of the old session.",
                )
              : code === 400
                ? t(
                    "Проверь длину логина и пароля.",
                    "Check the username and password.",
                  )
                : code === 429
                  ? t(
                      "Слишком много попыток. Подожди минуту.",
                      "Too many attempts. Wait a minute.",
                    )
                  : t(
                      "Нет связи с сервером. Попробуй ещё раз.",
                      "Cannot reach the server. Try again.",
                    ),
      );
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void run("start");
  }, []);
  useEffect(() => {
    document.documentElement.lang = localStorage.lang = ru ? "ru" : "en";
  }, [ru]);
  const account = data?.account;
  return (
    <div className="lobby">
      <Village />
      <nav>
        <strong>☀ {t("Первый свет", "First Light")}</strong>
        <button onClick={() => setRu(!ru)}>{ru ? "EN" : "RU"}</button>
        {account ? (
          <button disabled={busy} onClick={() => run("logout")}>
            {t("Выйти", "Sign out")}
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={() => {
              warn("");
              form("login");
              modal.current?.showModal();
            }}
          >
            {t("Войти", "Sign in")}
          </button>
        )}
      </nav>
      <section className="welcome">
        <div className="avatar">
          <Portrait
            player={{
              ...spawn,
              gear: { ...gear(spawn), look: profile?.look ?? person.look },
            }}
          />
          <span>{label}</span>
        </div>
        <div className="selection">
          <small>
            {data
              ? (account ?? t("Гостевой вход", "Guest session"))
              : t("Соединение…", "Connecting…")}
          </small>
          <h1>{t("Выбери героя", "Choose a character")}</h1>
          <div className="roster">
            {residents.map((r, i) => (
              <button
                key={i}
                aria-pressed={slot === i}
                disabled={busy}
                onClick={() => pick(i)}
              >
                {r.name[ru ? 0 : 1]}
              </button>
            ))}
          </div>
          <div className="journey">
            <b>{t("Первый день", "First day")}</b>
            <span>
              {profile?.count ?? 0} / {jobs.length}
            </span>
          </div>
          <progress max={jobs.length} value={profile?.count ?? 0} />
          <p>
            {profile
              ? t("Квартира", "Apartment") + " №" + (profile.plan + 1)
              : t(
                  "Новая квартира и свой рюкзак",
                  "A new apartment and backpack",
                )}
          </p>
          {error && !mode && <p role="alert">{error}</p>}
          <button
            className="begin"
            disabled={busy}
            onClick={() =>
              data ? run("choose", { slot, scope: data.scope }) : run("logout")
            }
          >
            {busy
              ? t("Подключение…", "Connecting…")
              : !data
                ? t("Вернуться к гостевому входу", "Return to guest")
                : account
                  ? t("Играть", "Play")
                  : t("Играть как гость", "Play as guest")}{" "}
            →
          </button>
          <p className="save-hint">
            {account
              ? t(
                  "Прогресс хранится в аккаунте.",
                  "Progress is saved to your account.",
                )
              : t(
                  "Гостевой прогресс привязан к этому браузеру.",
                  "Guest progress is linked to this browser.",
                )}
          </p>
          {!account && (
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                warn("");
                form("register");
                modal.current?.showModal();
              }}
            >
              {t("Создать аккаунт", "Create account")}
            </button>
          )}
        </div>
      </section>
      <dialog
        ref={modal}
        className="credentials"
        onClose={() => {
          form(null);
          warn("");
        }}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {mode && (
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              void run(mode, Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <button
              type="button"
              className="dismiss"
              disabled={busy}
              onClick={() => modal.current?.close()}
            >
              ×
            </button>
            <h2>
              {mode === "login"
                ? t("Вход", "Sign in")
                : t("Регистрация", "Create account")}
            </h2>
            <p>
              {t(
                "У аккаунта свои герои. Чтобы вернуться к гостевым, выйди из аккаунта.",
                "Accounts have separate characters. Sign out to return to your guest saves.",
              )}
            </p>
            <label>
              {t("Логин", "Username")}
              <input
                name="login"
                autoComplete="username"
                required
                minLength={3}
                maxLength={24}
                pattern="[a-zA-Zа-яА-ЯёЁ0-9_\-]{3,24}"
                placeholder={t(
                  "3–24 буквы, цифры, _ или -",
                  "3–24 letters, digits, _ or -",
                )}
              />
            </label>
            <label>
              {t("Пароль", "Password")}
              <input
                type="password"
                required
                name="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                minLength={8}
                maxLength={128}
                placeholder={t("От 8 символов", "8 characters or more")}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="begin" disabled={busy}>
              {mode === "login"
                ? t("Войти", "Sign in")
                : t("Создать аккаунт", "Create account")}
            </button>
            <button
              className="link"
              type="button"
              disabled={busy}
              onClick={() => {
                warn("");
                form(mode === "login" ? "register" : "login");
              }}
            >
              {mode === "login"
                ? t("Создать аккаунт", "Create account")
                : t("Уже есть аккаунт", "Already registered")}
            </button>
          </form>
        )}
      </dialog>
    </div>
  );
}

export function Guide({
  player,
  ru,
  go,
}: {
  player: Player;
  ru: boolean;
  go: (job: Job) => void;
}) {
  const done = progress(player),
    next = jobs.find((j) => !done.has(j[0]));
  const modal = useRef<HTMLDialogElement>(null);
  const title = ru ? "Первый день" : "First day";
  return (
    <>
      <button className="guide" onClick={() => modal.current?.showModal()}>
        <b>
          {title} · {done.size}/{jobs.length}
        </b>
        <span>
          {next
            ? next[ru ? 1 : 2] + " ›"
            : ru
              ? "Всё выполнено ✓"
              : "Complete ✓"}
        </span>
      </button>
      <dialog className="journal" ref={modal}>
        <button className="dismiss" onClick={() => modal.current?.close()}>
          ×
        </button>
        <h2>{title}</h2>
        <progress value={done.size} max={jobs.length} />
        {jobs.map(([id, a, b, hint, help], i) => (
          <div key={id} className={done.has(id) ? "done" : ""}>
            <strong>
              {done.has(id) ? "✓" : i + 1} · {ru ? a : b}
            </strong>
            {!done.has(id) && (
              <>
                <p>{ru ? hint : help}</p>
                <button
                  onClick={() => {
                    modal.current?.close();
                    go(id);
                  }}
                >
                  {id === "walk"
                    ? ru
                      ? "К игре"
                      : "Play"
                    : id === "snack"
                      ? ru
                        ? "Рюкзак"
                        : "Backpack"
                      : ru
                        ? "Подойти"
                        : "Go there"}{" "}
                  →
                </button>
              </>
            )}
          </div>
        ))}
      </dialog>
    </>
  );
}
