import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Hourglass,
  Loader2,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import { community } from "@/lib/community.functions";
import { directoryQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import {
  aboutUsd,
  cashoutAccess,
  cashoutIqd,
  cashoutMax,
  cashoutProblem,
  cashoutUsd,
  newKey,
  packageDiscount,
  shortCoins,
  type CashoutRequest,
  type CashoutState,
  type CoinPackage,
} from "@/lib/cashout";
import { CoinsPolicyLink } from "../coins-policy-page";
import { UserShell } from "../user-shell";
import { ResellerCorner } from "./reseller";
import { CopyUsername } from "./copy-username";
import { usePlayApp } from "@/lib/store-build";

export const cashoutQuery = () =>
  queryOptions({
    queryKey: ["cashout"],
    queryFn: async () => {
      const r = await community({ data: { op: "cashout_status" } });
      if (!("cashout" in r) || !r.cashout) throw new Error("Unavailable");
      return r.cashout;
    },
    refetchInterval: 60_000,
  });

export const coinPackagesQuery = () =>
  queryOptions({
    queryKey: ["coin-packages"],
    queryFn: async () => {
      const r = await community({ data: { op: "coin_packages" } });
      if (!("packages" in r) || !Array.isArray(r.packages)) throw new Error("Unavailable");
      return r.packages;
    },
    staleTime: 5 * 60_000,
  });

const fmt = (n: number) => n.toLocaleString("en");

/** The gold "K" coin used in the wallet screens. */
export function CoinMark({ size = 20 }: { size?: number }) {
  return (
    <span className="kt-co-coin" style={{ width: size, height: size }} aria-hidden>
      K
    </span>
  );
}

function daysUntil(iso: string | null) {
  if (!iso) return 0;
  return Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

/** Server reason → a sentence for people. */
function reasonText(t: (k: string) => string, message: string) {
  const known: Record<string, string> = {
    "Cash out is paused": "Cash out is paused for now.",
    "Name required": "Write your full name.",
    "Phone required": "Write a phone number we can call.",
    "Invalid city": "The city name is too long.",
    "Below the minimum": "That is below the minimum.",
    "A request is already waiting": "You already have a request waiting.",
    "Wallet unavailable": "This wallet cannot cash out.",
    "Not enough gift coins": "You don't have that many coins ready for cash.",
    "Weekly limit reached": "That is more than this week's limit.",
    "Request already decided": "This request was already answered.",
  };
  const hit = Object.keys(known).find((k) => message.includes(k));
  return t(hit ? known[hit]! : "Something went wrong. Try again.");
}

/** Wallet card: all coins, what can become money, what is still waiting, Buy / Cash out. */
export function WalletCashCard({
  balance,
  unlimited,
  locale,
}: {
  balance: number;
  unlimited: boolean;
  locale: string;
}) {
  const { t } = useI18n();
  const cash = useQuery(cashoutQuery());
  const n = cash.data?.numbers;
  const s = cash.data?.settings;
  const access = cashoutAccess(cash.data);
  const soon = access === "soon" || access === "loading";
  const play = usePlayApp();
  return (
    <section className="kt-wallet-card kt-co-card">
      <span className="kt-wallet-label">
        <CoinMark size={20} /> {t("Your coins")}
      </span>
      <strong dir="ltr">
        {unlimited ? "∞" : balance.toLocaleString(locale === "ckb" ? "en" : locale)}
      </strong>
      {!unlimited && !soon && !play && (
        <div className="kt-co-split">
          <div>
            <small>{t("Ready for cash")}</small>
            <b dir="ltr">{n ? fmt(n.cashable) : "…"}</b>
            {n && s && (
              <i>
                ≈ {fmt(cashoutUsd(n.cashable, s))} {t("dollars")}
              </i>
            )}
          </div>
          <div>
            <small>{t("Waiting {n} days").replace("{n}", String(s?.hold_days ?? 7))}</small>
            <b dir="ltr">{n ? fmt(n.waiting) : "…"}</b>
            {n && n.waiting > 0 && (
              <i>{t("Ready in {n} days").replace("{n}", String(daysUntil(n.next_ready_at)))}</i>
            )}
          </div>
        </div>
      )}
      {play ? null : soon ? (
        <div className="kt-co-acts">
          <span className="kt-co-btn is-white is-soon" aria-disabled>
            <ShoppingBag size={17} /> {t("Buy coins")}
            <em>{t("Coming soon")}</em>
          </span>
          <span className="kt-co-btn is-glass is-soon" aria-disabled>
            <Banknote size={17} /> {t("Cash out")}
            <em>{t("Coming soon")}</em>
          </span>
        </div>
      ) : (
        <div className="kt-co-acts">
          <Link to="/wallet/buy" className="kt-co-btn is-white">
            <ShoppingBag size={17} /> {t("Buy coins")}
          </Link>
          <Link to="/wallet/cashout" className="kt-co-btn is-glass">
            <Banknote size={17} /> {t("Cash out")}
          </Link>
        </div>
      )}
      {access === "preview" && !play && (
        <small className="kt-co-preview">{t("Only you see this. Users see Coming soon.")}</small>
      )}
    </section>
  );
}

function PageHead({ title }: { title: string }) {
  const { t } = useI18n();
  return (
    <header className="kt-rs-head">
      <Link to="/wallet" className="kt-icon-btn" aria-label={t("Wallet")}>
        <ArrowLeft size={20} className="rtl:rotate-180" />
      </Link>
      <h1>{title}</h1>
    </header>
  );
}

/** Shown to people while buying and cash out are still closed. */
export function CashoutSoon() {
  const { t } = useI18n();
  return (
    <div className="kt-co-soon">
      <span className="kt-co-soon-icon">
        <Hourglass size={30} />
      </span>
      <h2>{t("Coming soon")}</h2>
      <p>{t("Buying coins and turning gift coins into money will open soon.")}</p>
      <Link to="/wallet" className="kt-co-cta">
        {t("Back to wallet")}
      </Link>
    </div>
  );
}

/** The Google Play app has no buying, resellers or cash out (Play allows only its own billing). */
export function NotInThisApp() {
  const { t } = useI18n();
  return (
    <div className="kt-co-soon">
      <span className="kt-co-soon-icon">
        <Hourglass size={30} />
      </span>
      <h2>{t("Not available in this app")}</h2>
      <p>{t("This part of the wallet is not part of this version of the app.")}</p>
      <Link to="/wallet" className="kt-co-cta">
        {t("Back to wallet")}
      </Link>
    </div>
  );
}

function PreviewNote() {
  const { t } = useI18n();
  return <p className="kt-co-warn">{t("Only you see this. Users see Coming soon.")}</p>;
}

function Method({
  on,
  label,
  soon,
  onPick,
}: {
  on?: boolean;
  label: ReactNode;
  soon?: boolean;
  onPick?: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      role="radio"
      aria-checked={Boolean(on)}
      disabled={soon}
      className={`kt-co-method ${on ? "is-on" : ""}`}
      onClick={onPick}
    >
      <span className="kt-co-dot" />
      <span className="kt-co-method-label">{label}</span>
      {soon && <em>{t("Coming soon")}</em>}
    </button>
  );
}

/** Buy coins: packages in dinars, paid in cash to an approved reseller (banks come later). */
export function BuyCoinsPage() {
  const { t } = useI18n();
  const packs = useQuery(coinPackagesQuery());
  const access = cashoutAccess(useQuery(cashoutQuery()).data);
  const dir = useQuery(directoryQuery());
  const username = dir.data?.self.username ?? null;
  const list = packs.data ?? [];
  const [pick, setPick] = useState<string | null>(null);
  const [showSellers, setShowSellers] = useState(false);
  const play = usePlayApp();
  const chosen =
    list.find((p) => p.id === pick) ?? list.find((p) => p.coins === 1_000_000) ?? list[0];
  return (
    <UserShell>
      <div className="kt-page kt-narrow kt-co-page">
        <PageHead title={t("Buy coins")} />
        {play ? (
          <NotInThisApp />
        ) : access === "soon" ? (
          <CashoutSoon />
        ) : access === "loading" ? (
          <div className="kt-co-loading">
            <Loader2 className="animate-spin" />
          </div>
        ) : (
          <>
            {access === "preview" && <PreviewNote />}
            {packs.isPending ? (
              <div className="kt-co-loading">
                <Loader2 className="animate-spin" />
              </div>
            ) : list.length === 0 ? (
              <p className="kt-muted kt-center kt-pad">{t("No coin packages yet.")}</p>
            ) : (
              <div className="kt-co-packs" role="radiogroup" aria-label={t("Coin packages")}>
                {list.map((p) => (
                  <PackTile
                    key={p.id}
                    p={p}
                    all={list}
                    on={chosen?.id === p.id}
                    onPick={() => {
                      setPick(p.id);
                      setShowSellers(false);
                    }}
                  />
                ))}
              </div>
            )}
            <div className="kt-co-box">
              <h3>{t("Payment method")}</h3>
              <div role="radiogroup">
                <Method on label={t("Cash to a reseller")} />
                <Method soon label="FastPay" />
                <Method soon label="ZainCash" />
                <Method soon label="FIB" />
              </div>
            </div>
            {chosen && (
              <button
                type="button"
                className="kt-co-cta"
                onClick={() => setShowSellers(true)}
                aria-expanded={showSellers}
              >
                <span dir="ltr">{fmt(chosen.coins)}</span> {t("coins")} ·{" "}
                <span dir="ltr">{fmt(chosen.price)}</span> {t("dinars")}
              </button>
            )}
            {showSellers && chosen && (
              <div className="kt-co-next" role="status">
                <Store size={20} />
                <div>
                  <strong>{t("Pay a reseller in cash")}</strong>
                  <p>
                    {t("Tell the reseller your username and the package:")}{" "}
                    <b dir="ltr">
                      {fmt(chosen.coins)} · {fmt(chosen.price)} IQD
                    </b>
                  </p>
                  {username && <CopyUsername username={username} />}
                </div>
              </div>
            )}
            {showSellers && <ResellerCorner username={username} />}
            <p className="kt-co-foot">
              {t("Prices are in Iraqi dinars. Coins arrive as soon as the reseller sends them.")}{" "}
              <CoinsPolicyLink className="is-inline" />
            </p>
          </>
        )}
      </div>
    </UserShell>
  );
}

function PackTile({
  p,
  all,
  on,
  onPick,
}: {
  p: CoinPackage;
  all: CoinPackage[];
  on: boolean;
  onPick: () => void;
}) {
  const { t } = useI18n();
  const off = packageDiscount(p, all);
  const popular = p.coins === 1_000_000;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      className={`kt-co-pack ${on ? "is-on" : ""}`}
      onClick={onPick}
    >
      {popular ? (
        <span className="kt-co-tag is-gold">{t("Most popular")}</span>
      ) : off > 0 ? (
        <span className="kt-co-tag" dir="ltr">
          −{off}%
        </span>
      ) : null}
      <span className="kt-co-pack-n" dir="ltr">
        <CoinMark size={18} />
        {fmt(p.coins)}
      </span>
      <span className="kt-co-pack-pr">
        <span dir="ltr">{fmt(p.price)}</span> {p.currency === "IQD" ? t("dinars") : p.currency}
      </span>
      {p.currency === "IQD" && (
        <span className="kt-co-pack-usd" dir="ltr">
          ≈ ${aboutUsd(p.price)}
        </span>
      )}
    </button>
  );
}

function StatusPill({ status }: { status: CashoutRequest["status"] }) {
  const { t } = useI18n();
  const label =
    status === "pending"
      ? "Waiting"
      : status === "paid"
        ? "Paid"
        : status === "rejected"
          ? "Declined"
          : "Cancelled";
  return <span className={`kt-co-st is-${status}`}>{t(label)}</span>;
}

/** Cash out: pick an amount of ready gift coins, see the dinars, send one request. */
export function CashoutPage() {
  const { t } = useI18n();
  const cache = useQueryClient();
  const q = useQuery(cashoutQuery());
  const play = usePlayApp();
  return (
    <UserShell>
      <div className="kt-page kt-narrow kt-co-page">
        <PageHead title={t("Cash out")} />
        {play ? (
          <NotInThisApp />
        ) : cashoutAccess(q.data) === "soon" ? (
          <CashoutSoon />
        ) : q.data ? (
          <CashoutForm
            st={q.data}
            onChange={(next) => cache.setQueryData(cashoutQuery().queryKey, next)}
          />
        ) : q.isError ? (
          <p className="kt-muted kt-center kt-pad">{t("Something went wrong. Try again.")}</p>
        ) : (
          <div className="kt-co-loading">
            <Loader2 className="animate-spin" />
          </div>
        )}
      </div>
    </UserShell>
  );
}

export function CashoutForm({
  st,
  onChange,
}: {
  st: CashoutState;
  onChange: (next: CashoutState) => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const s = st.settings;
  const n = st.numbers;
  const max = cashoutMax(st);
  const pending = st.requests.find((r) => r.status === "pending");
  const [raw, setRaw] = useState(() => String(Math.min(max, Math.max(s.min_coins, 0)) || ""));
  const [name, setName] = useState(st.contact?.full_name ?? "");
  const [phone, setPhone] = useState(st.contact?.phone ?? "");
  const [city, setCity] = useState(st.contact?.city ?? "");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  // One key per intended request: a double tap or a retry never sends twice.
  const key = useRef(newKey());
  const coins = /^\d+$/.test(raw) ? Number(raw) : 0;
  const problem = cashoutProblem(coins, st);
  const chips = useMemo(() => {
    const list = [s.min_coins, 500_000, 1_000_000, 5_000_000].filter(
      (c, i, a) => c <= max && a.indexOf(c) === i,
    );
    return list.slice(0, 3);
  }, [s.min_coins, max]);
  const nameOk = name.trim().length >= 2;
  const phoneOk = /^\+?[0-9]{7,15}$/.test(phone.replace(/[\s\-()]/g, ""));
  const ready = !problem && nameOk && phoneOk && !busy;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy("send");
    setError("");
    try {
      const r = await community({
        data: {
          op: "cashout_request",
          coins,
          full_name: name.trim(),
          phone: phone.trim(),
          city: city.trim(),
          key: key.current,
        },
      });
      if ("cashout" in r && r.cashout) onChange(r.cashout);
      key.current = newKey();
      setSent(true);
      void cache.invalidateQueries({ queryKey: ["community-history"] });
    } catch (err) {
      setError(reasonText(t, err instanceof Error ? err.message : ""));
    } finally {
      setBusy("");
    }
  }

  async function cancel(id: string) {
    setBusy(id);
    setError("");
    try {
      const r = await community({ data: { op: "cashout_cancel", id } });
      if ("cashout" in r && r.cashout) onChange(r.cashout);
      setSent(false);
      void cache.invalidateQueries({ queryKey: ["community-history"] });
    } catch (err) {
      setError(reasonText(t, err instanceof Error ? err.message : ""));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      {sent && pending && (
        <div className="kt-co-done" role="status">
          <CheckCircle2 size={22} />
          <div>
            <strong>{t("Request sent")}</strong>
            <p>{t("Kurd Tik will call you to hand over the money.")}</p>
          </div>
        </div>
      )}
      {!s.enabled && st.admin && <PreviewNote />}
      {!s.enabled && !st.admin && <p className="kt-co-warn">{t("Cash out is paused for now.")}</p>}
      {n.unlimited && <p className="kt-co-warn">{t("This wallet cannot cash out.")}</p>}

      {!pending && (
        <form className="kt-co-form" onSubmit={submit}>
          <div className="kt-co-amount">
            <label htmlFor="kt-co-coins">{t("How many coins to cash out?")}</label>
            <div className="kt-co-amount-v">
              <CoinMark size={26} />
              <input
                id="kt-co-coins"
                dir="ltr"
                inputMode="numeric"
                autoComplete="off"
                value={raw ? fmt(Number(raw)) : ""}
                placeholder="0"
                onChange={(e) => setRaw(e.target.value.replace(/[^\d]/g, "").slice(0, 12))}
              />
            </div>
            <small>
              {t("Ready for cash")}: <b dir="ltr">{fmt(n.cashable)}</b> {t("coins")}
            </small>
            {chips.length > 0 && (
              <div className="kt-co-chips">
                {chips.map((c) => (
                  <button
                    key={c}
                    type="button"
                    dir="ltr"
                    className={coins === c ? "is-on" : ""}
                    onClick={() => setRaw(String(c))}
                  >
                    {shortCoins(c)}
                  </button>
                ))}
                {max >= s.min_coins && !chips.includes(max) && (
                  <button
                    type="button"
                    className={coins === max ? "is-on" : ""}
                    onClick={() => setRaw(String(max))}
                  >
                    {t("All")}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="kt-co-get">
            <span>{t("You receive")}</span>
            <b>
              <span dir="ltr">{fmt(cashoutIqd(coins, s))}</span> {t("dinars")}
            </b>
          </div>

          <ul className="kt-co-rules">
            <Rule ok>
              {t("Minimum {n} coins").replace("{n}", fmt(s.min_coins))} (
              <span dir="ltr">${fmt(cashoutUsd(s.min_coins, s))}</span>)
            </Rule>
            <Rule ok>
              {t("1 million coins = {usd} dollars ({iqd} dinars)")
                .replace("{usd}", String(s.usd_per_million))
                .replace("{iqd}", fmt(s.iqd_per_million))}
            </Rule>
            <Rule ok>
              {t("Only gift coins, {n} days after you received them").replace(
                "{n}",
                String(s.hold_days),
              )}
            </Rule>
            <Rule ok={st.verified}>
              {st.verified
                ? t("Your ID is checked")
                : t("The first time, we check your ID when we pay you")}
            </Rule>
            <Rule ok={n.week_left >= s.min_coins}>
              {t("Most in one week: {n} coins").replace("{n}", fmt(s.weekly_max_coins))}
              {n.week_used > 0 && (
                <>
                  {" "}
                  · {t("left")} <span dir="ltr">{fmt(n.week_left)}</span>
                </>
              )}
            </Rule>
          </ul>

          <div className="kt-co-box">
            <h3>{t("How you get the money")}</h3>
            <div role="radiogroup">
              <Method on label={t("Cash · Kurd Tik contacts you")} />
              <Method soon label="FastPay / ZainCash / FIB" />
            </div>
          </div>

          <div className="kt-co-box kt-co-contact">
            <h3>{t("Your details")}</h3>
            <label>
              <span>{t("Full name (as on your ID)")}</span>
              <input
                value={name}
                maxLength={80}
                autoComplete="name"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              <span>{t("Phone number")}</span>
              <input
                value={phone}
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                maxLength={24}
                placeholder="0750 000 0000"
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label>
              <span>{t("City")}</span>
              <input
                value={city}
                maxLength={60}
                autoComplete="address-level2"
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
          </div>

          {coins > 0 && problem && <p className="kt-co-hint">{reasonText(t, problem)}</p>}
          {error && (
            <p role="alert" className="kt-co-hint is-bad">
              {error}
            </p>
          )}
          <button type="submit" className="kt-co-cta" disabled={!ready}>
            {busy === "send" ? <Loader2 className="animate-spin" size={18} /> : null}
            {t("Send request")}
          </button>
        </form>
      )}

      <h2 className="kt-co-sec">{t("Your requests")}</h2>
      {st.requests.length === 0 ? (
        <p className="kt-muted kt-center kt-pad">{t("No requests yet.")}</p>
      ) : (
        <div className="kt-co-list">
          {st.requests.map((r) => (
            <div key={r.id} className="kt-co-it">
              <span className={`kt-co-ic is-${r.status}`}>
                {r.status === "paid" ? (
                  <Check size={18} />
                ) : r.status === "pending" ? (
                  <Clock size={18} />
                ) : (
                  <X size={18} />
                )}
              </span>
              <div>
                <b>
                  <span dir="ltr">{fmt(r.coins)}</span> {t("coins")} ·{" "}
                  <span dir="ltr">{fmt(r.iqd)}</span> {t("dinars")}
                </b>
                <small>
                  {new Date(r.created_at).toLocaleDateString()}
                  {r.note && ` · ${r.note}`}
                </small>
              </div>
              {r.status === "pending" ? (
                <span className="kt-co-it-end">
                  <StatusPill status={r.status} />
                  <button
                    type="button"
                    className="kt-co-cancel"
                    disabled={busy === r.id}
                    onClick={() => void cancel(r.id)}
                  >
                    {t("Cancel")}
                  </button>
                </span>
              ) : (
                <StatusPill status={r.status} />
              )}
            </div>
          ))}
        </div>
      )}
      {pending && error && (
        <p role="alert" className="kt-co-hint is-bad">
          {error}
        </p>
      )}
      <p className="kt-co-foot">
        <CoinsPolicyLink className="is-inline" />
      </p>
    </>
  );
}

function Rule({ ok, children }: { ok?: boolean; children: ReactNode }) {
  return (
    <li className={ok ? "is-ok" : "is-wait"}>
      {ok ? <Check size={15} /> : <Circle size={10} fill="currentColor" />}
      <span>{children}</span>
    </li>
  );
}
