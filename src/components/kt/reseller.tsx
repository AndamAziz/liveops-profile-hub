import { useEffect, useRef, useState, type FormEvent } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardPaste,
  Coins,
  Loader2,
  MapPin,
  RotateCcw,
  Send,
  Store,
  UserX,
  X,
} from "lucide-react";
import { community } from "@/lib/community.functions";
import { useI18n } from "@/lib/i18n";
import { timeAgo } from "@/lib/video-queries";
import {
  cleanUsername,
  groupByPlace,
  RESELLER_PLACE_NAMES,
  RESELLER_AMOUNTS,
  RESELLER_MAX,
  resellerError,
  type ResellerPerson,
  type ResellerSent,
} from "@/lib/reseller";
import { Avatar } from "./avatar";
import { VerifiedTick } from "./verified";
import { CopyUsername } from "./copy-username";
import { LevelBadge } from "../level-badge";
import { UserShell } from "../user-shell";
import { usePlayApp } from "@/lib/store-build";

export const resellerListQuery = () =>
  queryOptions({
    queryKey: ["reseller-list"],
    queryFn: async () => {
      const r = await community({ data: { op: "reseller_list" } });
      if (!("resellers" in r) || !r.resellers || Array.isArray(r.resellers))
        throw new Error("Unavailable");
      return r.resellers;
    },
    staleTime: 60_000,
  });

export const resellerDashboardQuery = () =>
  queryOptions({
    queryKey: ["reseller-dashboard"],
    queryFn: async () => {
      const r = await community({ data: { op: "reseller_dashboard" } });
      if (!("dashboard" in r) || !r.dashboard) throw new Error("Unavailable");
      return r.dashboard;
    },
    refetchInterval: 20_000,
  });

const fmt = (n: number) => n.toLocaleString("en");

function PersonLine({ p, size = 40 }: { p: ResellerPerson; size?: number }) {
  return (
    <span className="kt-rs-person">
      <Avatar src={p.avatar_url} name={p.name} size={size} />
      <span className="kt-rs-person-main">
        <strong>
          <span dir="auto">{p.name || p.username}</span>
          <VerifiedTick id={p.id} size={14} />
          <LevelBadge level={p.level} userId={p.id} />
        </strong>
        <CopyUsername username={p.username} compact />
      </span>
    </span>
  );
}

/** Wallet: resellers to buy coins from (with your own username to send them), or your dashboard link. */
export function ResellerCorner({ username }: { username: string | null }) {
  const { t } = useI18n();
  const list = useQuery(resellerListQuery());
  const play = usePlayApp();
  if (!list.data || play) return null;
  const { me, resellers } = list.data;
  const others = resellers.filter((r) => r.username !== username);
  if (!me && others.length === 0) return null;
  return (
    <section className="kt-rs-corner">
      {me && (
        <Link to="/reseller" className="kt-rs-open">
          <Store size={20} />
          <span>
            <strong>{t("Reseller dashboard")}</strong>
            <small>{t("Send coins to your customers")}</small>
          </span>
        </Link>
      )}
      {others.length > 0 && (
        <div className="kt-rs-buy">
          <h2 className="kt-h2">{t("Buy coins from a reseller")}</h2>
          <ol className="kt-rs-steps">
            <li>
              <span>{t("Copy your username")}</span>
              <CopyUsername username={username} />
            </li>
            <li>{t("Send it to a reseller below and pay them")}</li>
            <li>{t("The coins arrive in your wallet at once")}</li>
          </ol>
          {groupByPlace(others).map((g, _i, all) => (
            <div key={g.place} className="kt-rs-place">
              {(all.length > 1 || g.place !== "other") && (
                <h3 className="kt-rs-city">
                  <MapPin size={14} />
                  {g.place === "other" ? t("Other cities") : t(RESELLER_PLACE_NAMES[g.place])}
                </h3>
              )}
              <div className="kt-rs-list">
                {g.people.map((r) => (
                  <Link
                    key={r.id}
                    to="/profile/$userId"
                    params={{ userId: r.id }}
                    className="kt-rs-row"
                  >
                    <PersonLine p={r} />
                    <span className="kt-rs-tag">
                      <Store size={13} /> {t("Reseller")}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

type Lookup =
  | { state: "idle" }
  | { state: "loading"; name: string }
  | { state: "found"; name: string; person: ResellerPerson & { self: boolean } }
  | { state: "missing"; name: string };

/** The reseller's page: paste a username, pick an amount, send. */
export function ResellerPage() {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const dash = useQuery(resellerDashboardQuery());
  const play = usePlayApp();
  const [raw, setRaw] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const [amount, setAmount] = useState<number | null>(null);
  const [custom, setCustom] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<ResellerSent | null>(null);
  const [pasteFailed, setPasteFailed] = useState(false);
  // One key per intended sale: a double tap or a retry never sends twice.
  const key = useRef(crypto.randomUUID());
  const input = useRef<HTMLInputElement>(null);
  const name = cleanUsername(raw);

  useEffect(() => {
    key.current = crypto.randomUUID();
    setConfirming(false);
    if (!name) {
      setLookup({ state: "idle" });
      return;
    }
    setLookup({ state: "loading", name });
    let live = true;
    const id = window.setTimeout(async () => {
      try {
        const r = await community({ data: { op: "reseller_lookup", username: name } });
        if (!live) return;
        const person = "customer" in r ? r.customer : null;
        setLookup(person ? { state: "found", name, person } : { state: "missing", name });
      } catch {
        if (live) setLookup({ state: "missing", name });
      }
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [name]);

  const value = amount ?? (/^\d+$/.test(custom) ? Number(custom) : 0);
  const customer = lookup.state === "found" && !lookup.person.self ? lookup.person : null;
  const balance = dash.data?.balance ?? 0;
  const unlimited = dash.data?.unlimited ?? false;
  const tooMuch = !unlimited && value > balance;
  const ready = Boolean(customer) && value >= 1 && value <= RESELLER_MAX && !tooMuch;

  async function paste() {
    setPasteFailed(false);
    try {
      const text = await navigator.clipboard.readText();
      if (text) setRaw(text.trim());
      else throw new Error("empty");
    } catch {
      setPasteFailed(true);
      input.current?.focus();
    }
  }

  function reset() {
    setDone(null);
    setRaw("");
    setAmount(null);
    setCustom("");
    setNote("");
    setError("");
    setConfirming(false);
    key.current = crypto.randomUUID();
    input.current?.focus();
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!ready || !customer) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await community({
        data: {
          op: "reseller_send",
          username: customer.username,
          amount: value,
          key: key.current,
          note: note.trim(),
        },
      });
      if (!("sent" in r) || !r.sent) throw new Error("Unable");
      setDone(r.sent);
      setConfirming(false);
      key.current = crypto.randomUUID();
      void cache.invalidateQueries({ queryKey: ["reseller-dashboard"] });
      void cache.invalidateQueries({ queryKey: ["community-history"] });
    } catch (err) {
      setError(t(resellerError(err instanceof Error ? err.message : "")));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  if (dash.isError || play)
    return (
      <UserShell>
        <div className="kt-page kt-narrow kt-empty">
          <Store size={36} />
          <h2>{t("This page is for resellers")}</h2>
          <Link to="/wallet" className="kt-btn kt-btn-grad">
            {t("Wallet")}
          </Link>
        </div>
      </UserShell>
    );

  return (
    <UserShell>
      <div className="kt-page kt-narrow kt-rs">
        <header className="kt-rs-head">
          <Link to="/wallet" className="kt-icon-btn" aria-label={t("Wallet")}>
            <ArrowLeft size={20} className="rtl:rotate-180" />
          </Link>
          <h1>{t("Reseller dashboard")}</h1>
        </header>

        <section className="kt-rs-balance">
          <span>
            <Coins size={16} /> {t("Coins to sell")}
          </span>
          <strong>{dash.data ? (unlimited ? "∞" : fmt(balance)) : "…"}</strong>
          <div className="kt-rs-stats">
            <span>
              <b>{fmt(dash.data?.today.coins ?? 0)}</b>
              <small>{t("Sold today")}</small>
            </span>
            <span>
              <b>{fmt(dash.data?.today.count ?? 0)}</b>
              <small>{t("Sales today")}</small>
            </span>
            <span>
              <b>{fmt(dash.data?.total.customers ?? 0)}</b>
              <small>{t("Customers")}</small>
            </span>
          </div>
        </section>

        {done ? (
          <section className="kt-rs-done" role="status">
            <CheckCircle2 size={44} />
            <h2>
              {t("Sent")} {fmt(done.amount)} {t("Coins")}
            </h2>
            <PersonLine p={done.customer} size={48} />
            <p>
              {t("Your balance")}: <b>{unlimited ? "∞" : fmt(done.balance)}</b>
            </p>
            <button type="button" className="kt-btn kt-btn-grad" onClick={reset}>
              <RotateCcw size={17} /> {t("New sale")}
            </button>
          </section>
        ) : (
          <form className="kt-rs-form" onSubmit={send}>
            <label className="kt-rs-label" htmlFor="kt-rs-user">
              {t("Customer's username")}
            </label>
            <div className="kt-rs-userbox">
              <span>@</span>
              <input
                id="kt-rs-user"
                ref={input}
                dir="ltr"
                value={raw}
                placeholder="username"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                inputMode="text"
                maxLength={200}
                onChange={(e) => setRaw(e.target.value)}
              />
              {raw ? (
                <button type="button" aria-label={t("Clear")} onClick={() => setRaw("")}>
                  <X size={18} />
                </button>
              ) : (
                <button type="button" className="is-paste" onClick={paste}>
                  <ClipboardPaste size={17} /> {t("Paste")}
                </button>
              )}
            </div>
            {pasteFailed && !raw && (
              <small className="kt-rs-hint">{t("Long-press the box and choose Paste.")}</small>
            )}
            <div className="kt-rs-found" aria-live="polite">
              {lookup.state === "loading" && <Loader2 size={18} className="animate-spin" />}
              {lookup.state === "missing" && (
                <p className="kt-rs-miss">
                  <UserX size={18} /> {t("No account with that username.")}
                </p>
              )}
              {lookup.state === "found" && lookup.person.self && (
                <p className="kt-rs-miss">{t("You can't send coins to yourself.")}</p>
              )}
              {customer && (
                <div className="kt-rs-card">
                  <PersonLine p={customer} size={52} />
                  <CheckCircle2 size={20} className="kt-rs-ok" />
                </div>
              )}
            </div>

            <label className="kt-rs-label">{t("Coins")}</label>
            <div className="kt-rs-amounts">
              {RESELLER_AMOUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={amount === n ? "is-active" : ""}
                  onClick={() => {
                    setAmount(n);
                    setCustom("");
                    setConfirming(false);
                    key.current = crypto.randomUUID();
                  }}
                >
                  <Coins size={14} /> {fmt(n)}
                </button>
              ))}
            </div>
            <input
              className="kt-rs-custom"
              dir="ltr"
              inputMode="numeric"
              placeholder={t("Other amount")}
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value.replace(/\D/g, "").slice(0, 9));
                setAmount(null);
                setConfirming(false);
                key.current = crypto.randomUUID();
              }}
            />
            {tooMuch && value > 0 && (
              <small className="kt-rs-hint is-bad">{t("You don't have enough coins.")}</small>
            )}
            <input
              className="kt-rs-custom"
              placeholder={t("Note (optional)")}
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
            />

            {error && (
              <p role="alert" className="kt-rs-hint is-bad">
                {error}
              </p>
            )}
            {confirming && customer ? (
              <div className="kt-rs-confirm">
                <p>
                  {t("Send")} <b>{fmt(value)}</b> {t("Coins")} →{" "}
                  <b dir="ltr">@{customer.username}</b>?
                </p>
                <div>
                  <button
                    type="button"
                    className="kt-btn kt-btn-ghost"
                    onClick={() => setConfirming(false)}
                    disabled={busy}
                  >
                    {t("Cancel")}
                  </button>
                  <button type="submit" className="kt-btn kt-btn-grad" disabled={busy}>
                    {busy ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}{" "}
                    {t("Confirm")}
                  </button>
                </div>
              </div>
            ) : (
              <button type="submit" className="kt-btn kt-btn-grad kt-rs-send" disabled={!ready}>
                <Send size={17} />{" "}
                {value > 0 ? `${t("Send")} ${fmt(value)} ${t("Coins")}` : t("Send coins")}
              </button>
            )}
          </form>
        )}

        <h2 className="kt-h2">{t("Recent sales")}</h2>
        <div className="kt-rs-recent">
          {(dash.data?.recent ?? []).map((x) => (
            <div key={x.id} className="kt-rs-sale">
              <PersonLine p={x.customer} size={36} />
              <span className="kt-rs-sale-amt">
                <b>+{fmt(x.amount)}</b>
                <small>{timeAgo(x.created_at, locale)}</small>
              </span>
              <button
                type="button"
                className="kt-rs-again"
                onClick={() => {
                  setDone(null);
                  setRaw(x.customer.username);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {t("Send again")}
              </button>
            </div>
          ))}
          {dash.data && dash.data.recent.length === 0 && (
            <p className="kt-muted kt-center kt-pad">{t("No sales yet")}</p>
          )}
        </div>
      </div>
    </UserShell>
  );
}
