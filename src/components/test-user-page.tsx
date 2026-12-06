import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Gift, LogOut, Radio, Sun, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { claimTestCoins, getTestAccount, sendTestGift } from "@/lib/test-user.functions";
import { loginSchema } from "@/lib/validation";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { GiftArt } from "./gift-art";
import { LevelBadge } from "./level-badge";

export function TestUserPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const load = useServerFn(getTestAccount);
  const send = useServerFn(sendTestGift);
  const claim = useServerFn(claimTestCoins);
  const [account, setAccount] = useState<{ id: string; email: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [giftId, setGiftId] = useState("");
  const pending = useRef<{ giftId: string; roomId: string; key: string } | null>(null);
  async function readSession() {
    const { data } = await supabase.auth.getUser();
    setAccount(data.user ? { id: data.user.id, email: data.user.email ?? "" } : null);
    setChecking(false);
  }
  useEffect(() => {
    void readSession();
  }, []);
  const query = useQuery({
    queryKey: ["test-account", account?.id],
    queryFn: () => load(),
    enabled: !!account,
    retry: false,
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success || (mode === "signup" && password.length < 8)) {
      setError("Enter a valid email and a password with at least 8 characters for sign up.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await supabase.auth.signUp({
          ...parsed.data,
          options: { emailRedirectTo: `${window.location.origin}/test-user` },
        });
        if (result.error) throw new Error("Unable to create your account. Please try again.");
        setPassword("");
        setMode("signin");
        setNotice("Check your email to confirm your account, then sign in.");
      } else {
        const result = await supabase.auth.signInWithPassword(parsed.data);
        if (result.error)
          throw new Error("Unable to sign in. Check your email, password and email confirmation.");
        await readSession();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setBusy(true);
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/test-user`,
      });
      if (result.error) throw new Error("Unable to sign in with Google.");
      if (!result.redirected) await readSession();
    } catch {
      setError("Unable to sign in with Google. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setAccount(null);
    setError("");
    setNotice("");
    await navigate({ to: "/test-user", replace: true });
  }
  async function gift() {
    const data = query.data;
    if (!data || data.admin || !data.room || !giftId) return;
    const roomId = data.room.id;
    if (!pending.current || pending.current.giftId !== giftId || pending.current.roomId !== roomId)
      pending.current = { giftId, roomId, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await send({ data: { giftId, roomId, idempotencyKey: pending.current.key } });
      pending.current = null;
      await query.refetch();
      setNotice(`Gift sent. Transaction ${result.transactionId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gift not sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function coins() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await claim();
      await query.refetch();
      setNotice("100 test coins claimed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to claim test coins.");
    } finally {
      setBusy(false);
    }
  }
  const data = query.data;
  const selected = data && !data.admin ? data.gifts.find((g) => g.id === giftId) : undefined;
  return (
    <div className="min-h-svh bg-background">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-5 sm:px-10">
        <div className="brand">
          <span className="brand-mark">
            <Sun size={23} />
          </span>
          <span>
            Kurd Tik<span className="brand-admin">TEST USER</span>
          </span>
        </div>
        {account && (
          <Button variant="outline" onClick={signOut}>
            <LogOut size={16} />
            Sign out
          </Button>
        )}
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-10">
        <h1 className="mb-2 text-3xl font-semibold">Test user</h1>
        {checking ? (
          <p role="status" className="text-muted-foreground">
            Loading your account…
          </p>
        ) : !account ? (
          <section className="login-panel mx-auto mt-8 pb-6" aria-label="User sign in">
            <h2 className="text-lg font-semibold">
              {mode === "signup" ? "Create account" : "Sign in"}
            </h2>
            <form onSubmit={submit}>
              <label htmlFor="test-email">Email address</label>
              <Input
                id="test-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
              />
              <label htmlFor="test-password">Password</label>
              <Input
                id="test-password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                maxLength={128}
              />
              <Button className="mt-6 w-full" disabled={busy} type="submit">
                {mode === "signup" ? "Create account" : "Sign in"}
              </Button>
            </form>
            <Button
              className="mt-3 w-full"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError("");
                setNotice("");
              }}
            >
              {mode === "signin" ? "Create account" : "Already have an account? Sign in"}
            </Button>
            <div className="login-divider">
              <span>or</span>
            </div>
            <Button className="w-full" variant="outline" onClick={google} disabled={busy}>
              Continue with Google
            </Button>
          </section>
        ) : query.isPending ? (
          <p role="status">Loading profile and wallet…</p>
        ) : query.isError ? (
          <div>
            <p role="alert">Unable to load your account.</p>
            <Button variant="outline" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        ) : data?.admin ? (
          <section className="mt-8 space-y-4">
            <p>This page is for normal-user accounts. You are signed in as an administrator.</p>
            <Button onClick={() => navigate({ to: "/admin/users", search: { page: 0, q: "" } })}>
              Open admin console
            </Button>
          </section>
        ) : data ? (
          <>
            <section
              className="mt-7 grid gap-6 border-y border-border py-6 sm:grid-cols-3"
              aria-label="Your account"
            >
              <div className="min-w-0">
                <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <UserRound size={16} />
                  Profile
                </p>
                <div className="flex items-center gap-2">
                  <h2 className="break-words text-lg font-semibold">
                    {data.profile.display_name || "User"}
                  </h2>
                  <LevelBadge level={data.profile.level} />
                </div>
                <p className="mt-2 break-all text-sm text-muted-foreground">{account.email}</p>
                {data.profile.bio && <p className="mt-2 text-sm">{data.profile.bio}</p>}
              </div>
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
                  <Coins size={16} />
                  Wallet balance
                </p>
                <p className="text-3xl font-semibold" data-testid="wallet-balance">
                  {data.wallet.balance.toLocaleString()}{" "}
                  <span className="text-sm font-normal text-muted-foreground">coins</span>
                </p>
                {data.wallet.test_coins_claimed ? (
                  <p className="mt-3 text-sm text-muted-foreground">Test coins already claimed</p>
                ) : (
                  <Button className="mt-3" variant="outline" disabled={busy} onClick={coins}>
                    <Coins size={14} />
                    Claim 100 test coins
                  </Button>
                )}
              </div>
              <div>
                <p className="mb-3 text-sm text-muted-foreground">Level</p>
                <p className="text-3xl font-semibold" data-testid="user-level">
                  {data.profile.level}
                </p>
                <p className="mt-2 text-sm text-muted-foreground" data-testid="total-sent">
                  {data.profile.total_coins_sent.toLocaleString()} coins sent
                </p>
              </div>
            </section>
            <section className="py-7">
              <div className="mb-5 flex items-center gap-3">
                <Radio className="text-primary" />
                <div>
                  <h2 className="text-xl font-semibold">
                    {data.room?.title ?? "Test room unavailable"}
                  </h2>
                  {data.room && (
                    <p className="text-sm text-muted-foreground">
                      Host: {data.room.profiles?.display_name || "Test host"}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {data.gifts.map((g) => (
                  <Button
                    key={g.id}
                    variant="outline"
                    aria-pressed={giftId === g.id}
                    aria-label={`Select ${g.name}`}
                    className={`h-auto min-h-40 flex-col whitespace-normal p-4 ${giftId === g.id ? "border-primary bg-accent" : "bg-card"}`}
                    onClick={() => {
                      setGiftId(g.id);
                      setNotice("");
                    }}
                    disabled={busy}
                  >
                    <GiftArt artKey={g.art_key} rarity={g.rarity} />
                    <span className="text-center">{g.name}</span>
                    <span className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Coins size={14} />
                      {g.coin_cost.toLocaleString()}
                    </span>
                  </Button>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <Button
                  onClick={gift}
                  disabled={
                    busy ||
                    !selected ||
                    !data.room ||
                    data.wallet.balance < (selected?.coin_cost ?? 0)
                  }
                >
                  <Gift size={16} />
                  {busy ? "Sending…" : selected ? `Send ${selected.name}` : "Send gift"}
                </Button>
                {selected && data.wallet.balance < selected.coin_cost && (
                  <p className="text-sm text-muted-foreground">Not enough coins for this gift.</p>
                )}
              </div>
            </section>
          </>
        ) : null}
        {error && (
          <p className="form-error mt-4" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="form-notice mt-4 break-all" role="status">
            {notice}
          </p>
        )}
      </main>
    </div>
  );
}
