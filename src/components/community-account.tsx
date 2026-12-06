import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Save, Upload, Trash2, ArrowLeft, ArrowRight, Bell } from "lucide-react";
import { community } from "@/lib/community.functions";
import {
  authenticatedApi,
  directoryQuery,
  historyQuery,
  notificationsQuery,
} from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { UserShell } from "./user-shell";
import { PersonDetails } from "./profile-preview";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";

export function ProfilePage({ id }: { id: string }) {
  const { data } = useSuspenseQuery(directoryQuery());
  const { t } = useI18n();
  const [edit, setEdit] = useState(false);
  const [list, setList] = useState<"followers" | "followed" | null>(null);
  const followList = useQuery({
    ...directoryQuery("", list ?? "followers", 0, id),
    enabled: Boolean(list),
  });
  return (
    <UserShell>
      <div className="flex justify-between gap-4 mb-7">
        <h1 className="text-2xl font-semibold">{t("Profile")}</h1>
        {data.self.id === id && (
          <Button variant="outline" onClick={() => setEdit(true)}>
            {t("Edit profile")}
          </Button>
        )}
      </div>
      <div className="max-w-xl">
        <PersonDetails id={id} />
        <div className="flex gap-3 mt-5 border-t border-border pt-5">
          <Button
            variant="ghost"
            onClick={() => setList(list === "followers" ? null : "followers")}
          >
            {t("Followers")}
          </Button>
          <Button variant="ghost" onClick={() => setList(list === "followed" ? null : "followed")}>
            {t("Following")}
          </Button>
        </div>
        {list && (
          <div className="space-y-3 mt-4">
            {followList.data?.profiles.map((p) => (
              <div key={p.id} className="border-b border-border py-3">
                <PersonDetails id={p.id} />
              </div>
            ))}
            {followList.data?.profiles.length === 0 && <p>{t("No results")}</p>}
          </div>
        )}
      </div>
      <Dialog open={edit} onOpenChange={setEdit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Edit profile")}</DialogTitle>
            <DialogDescription>Kurd Tik</DialogDescription>
          </DialogHeader>
          <ProfileEditor onDone={() => setEdit(false)} />
        </DialogContent>
      </Dialog>
    </UserShell>
  );
}
function ProfileEditor({ onDone }: { onDone: () => void }) {
  const { data } = useSuspenseQuery(directoryQuery());
  const { t } = useI18n();
  const run = useServerFn(community);
  const cache = useQueryClient();
  const [p, setP] = useState({
    display_name: data.self.display_name,
    bio: data.self.bio,
    username: data.self.username ?? "",
    avatar_url: data.self.avatar_url,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await run({ data: { op: "save_profile", profile: p } });
      await cache.invalidateQueries({ queryKey: ["community-directory"] });
      await cache.invalidateQueries({ queryKey: ["community-profile"] });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <label className="block text-sm">
        {t("Display name")}
        <Input
          value={p.display_name}
          maxLength={80}
          onChange={(e) => setP({ ...p, display_name: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        {t("Username")}
        <Input
          dir="ltr"
          required
          pattern="[a-z0-9_]{3,34}"
          maxLength={34}
          value={p.username}
          onChange={(e) => setP({ ...p, username: e.target.value.toLowerCase() })}
        />
      </label>
      <label className="block text-sm">
        {t("Biography")}
        <Input
          value={p.bio}
          maxLength={500}
          onChange={(e) => setP({ ...p, bio: e.target.value })}
        />
      </label>
      <label className="block text-sm">
        <span className="flex gap-2 items-center mb-2">
          <Upload size={15} />
          {t("Profile photo")}
        </span>
        <Input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (
              file.size > 2 * 1024 * 1024 ||
              !["image/png", "image/jpeg", "image/webp"].includes(file.type)
            ) {
              setError("PNG / JPEG / WebP · ≤2 MB");
              return;
            }
            setBusy(true);
            try {
              const path = `${data.self.id}/${crypto.randomUUID()}.${file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp"}`;
              const r = await supabase.storage
                .from("profile-avatars")
                .upload(path, file, { contentType: file.type, upsert: false });
              if (r.error) throw r.error;
              setP((v) => ({
                ...v,
                avatar_url: supabase.storage.from("profile-avatars").getPublicUrl(path).data
                  .publicUrl,
              }));
            } catch {
              setError(t("Try again"));
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {p.avatar_url && (
        <div className="flex items-center gap-3">
          <img
            src={p.avatar_url}
            alt={t("Profile photo")}
            className="w-14 h-14 rounded-md object-cover"
          />
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-label={t("Delete account")}
            title={t("Profile photo")}
            onClick={() => setP({ ...p, avatar_url: null })}
          >
            <Trash2 />
          </Button>
        </div>
      )}
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <Button disabled={busy} type="submit">
        <Save />
        {t("Save")}
      </Button>
    </form>
  );
}
export function WalletPage() {
  const [page, setPage] = useState(0);
  const { data } = useSuspenseQuery(historyQuery(page));
  const { t } = useI18n();
  return (
    <UserShell>
      <h1 className="text-2xl font-semibold mb-5">{t("Wallet")}</h1>
      <p className="text-muted-foreground text-sm">{t("Balance")}</p>
      <p className="text-4xl font-semibold mt-2 mb-8">
        {data.wallet.balance.toLocaleString()}{" "}
        <span className="text-base text-muted-foreground">{t("Coins")}</span>
      </p>
      <h2 className="text-lg mb-4">{t("History")}</h2>
      <div className="divide-y divide-border border-y border-border">
        {data.ledger.map((l) => (
          <div key={l.id} className="flex flex-wrap justify-between gap-3 py-4 text-sm">
            <span>
              <strong>{l.reason}</strong>
              <span className="block text-muted-foreground text-xs mt-1">
                {new Date(l.created_at).toLocaleString()}
              </span>
            </span>
            <span className={l.delta > 0 ? "text-primary" : "text-foreground"}>
              {l.delta > 0 ? "+" : ""}
              {l.delta.toLocaleString()} · {l.balance_after.toLocaleString()}
            </span>
          </div>
        ))}
        {data.ledger.length === 0 && (
          <p className="py-6 text-muted-foreground">{t("No transactions")}</p>
        )}
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Previous")}
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
        >
          <ArrowLeft />
        </Button>
        <span className="py-2">{page + 1}</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Next")}
          disabled={data.ledger.length < 25}
          onClick={() => setPage(page + 1)}
        >
          <ArrowRight />
        </Button>
      </div>
      <h2 className="text-lg mt-7 mb-3">{t("Purchases")}</h2>
      {data.purchases.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("No purchases")}</p>
      ) : (
        data.purchases.map((p) => (
          <p key={p.id}>
            {p.status} · {p.coins} · {p.currency} {(p.amount_minor / 100).toFixed(2)}
          </p>
        ))
      )}
    </UserShell>
  );
}
export function NotificationsPage() {
  const { data } = useSuspenseQuery(notificationsQuery());
  const run = useServerFn(community);
  const cache = useQueryClient();
  const { t } = useI18n();
  return (
    <UserShell>
      <h1 className="text-2xl font-semibold mb-6">{t("Notifications")}</h1>
      {data.length === 0 && (
        <div className="empty-broadcast">
          <Bell />
          <p>{t("No notifications")}</p>
        </div>
      )}
      <div className="divide-y divide-border">
        {data.map((n) => (
          <div key={n.id} className="flex justify-between items-start gap-4 py-5">
            <div className="min-w-0">
              <h2>{t(n.title)}</h2>
              <p className="text-muted-foreground text-sm break-words">{n.body}</p>
              <p className="text-xs text-muted-foreground mt-2">
                {new Date(n.created_at).toLocaleString()}
              </p>
            </div>
            {!n.read_at && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await run({ data: { op: "notification_read", id: n.id } });
                  await cache.invalidateQueries({ queryKey: ["community-notifications"] });
                }}
              >
                {t("Mark as read")}
              </Button>
            )}
          </div>
        ))}
      </div>
    </UserShell>
  );
}
export function AccountPage() {
  const { t } = useI18n();
  const run = useServerFn(community);
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(true);
  const [social, setSocial] = useState(true);
  const blocked = useQuery({
    queryKey: ["community-blocked"],
    queryFn: async () => {
      const r = await community({ data: { op: "blocked" } });
      if (!("blocked" in r)) throw new Error("Unavailable");
      return r.blocked;
    },
  });
  return (
    <UserShell>
      <h1 className="text-2xl font-semibold mb-7">{t("Settings")}</h1>
      <section className="max-w-lg space-y-5 border-y border-border py-6">
        <div className="flex justify-between gap-4">
          <label htmlFor="notify-live">{t("Live notifications")}</label>
          <Switch id="notify-live" checked={live} onCheckedChange={setLive} />
        </div>
        <div className="flex justify-between gap-4">
          <label htmlFor="notify-social">{t("Social notifications")}</label>
          <Switch id="notify-social" checked={social} onCheckedChange={setSocial} />
        </div>
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await authenticatedApi("live/interactions", { op: "preferences", live, social });
            } catch {
              setError(t("Try again"));
            }
          }}
        >
          <Save />
          {t("Save")}
        </Button>
      </section>
      <section className="max-w-lg py-7 border-b border-border">
        <h2 className="text-lg mb-4">{t("Blocked users")}</h2>
        {blocked.data?.map((b) => (
          <div key={b.blocked_id} className="flex justify-between gap-4 py-3">
            <span>{b.profiles?.display_name || b.profiles?.username}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await run({ data: { op: "social", action: "unblock", target: b.blocked_id } });
                await blocked.refetch();
                await cache.invalidateQueries({ queryKey: ["community-directory"] });
              }}
            >
              {t("Unblock")}
            </Button>
          </div>
        ))}
        {blocked.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("No results")}</p>
        )}
      </section>
      <section className="max-w-lg py-7">
        <h2 className="text-lg text-destructive mb-3">{t("Delete account")}</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {t("Financial and moderation history may be retained")}
        </p>
        <label className="text-sm">
          {t("Type DELETE to confirm")}
          <Input
            dir="ltr"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            className="mt-2"
          />
        </label>
        <Button
          variant="destructive"
          className="mt-4"
          disabled={confirmation !== "DELETE" || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await run({ data: { op: "close_account", confirmation: "DELETE" } });
              await cache.cancelQueries();
              cache.clear();
              await supabase.auth.signOut();
              await navigate({ to: "/auth" });
            } catch {
              setError(t("Try again"));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Trash2 />
          {t("Delete account")}
        </Button>
      </section>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </UserShell>
  );
}
